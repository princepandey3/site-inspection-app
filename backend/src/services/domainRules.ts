import type { RFIStatus } from '../models/RFI.js';
import type { InspectionDecision } from '../models/Inspection.js';

export function parseChainageToMetres(val: string): number {
  const cleaned = String(val || '').trim();
  const plusMatch = cleaned.match(/^(\d+)\+(\d{1,3})$/);
  if (plusMatch) {
    return (
      parseInt(plusMatch[1], 10) * 1000 +
      parseInt(plusMatch[2].padEnd(3, '0').slice(0, 3), 10)
    );
  }
  const num = parseFloat(cleaned);
  return Number.isNaN(num) ? 0 : Math.round(num);
}

export function calculateSectionLength(chainageFrom: string, chainageTo: string): number {
  const start = parseChainageToMetres(chainageFrom);
  const end = parseChainageToMetres(chainageTo);
  return Math.max(0, end - start);
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function evaluateGpsProximity(
  lat: number,
  lng: number,
  targetLat: number,
  targetLng: number,
  maxMeters = 200
) {
  const distanceFromTargetMeters = haversineDistanceMeters(lat, lng, targetLat, targetLng);
  const outOfBoundsFlag = distanceFromTargetMeters > maxMeters;
  return { distanceFromTargetMeters, outOfBoundsFlag };
}

export function evaluateHonestTimes(deviceCapturedAt: Date, serverReceivedAt: Date) {
  const diffMs = serverReceivedAt.getTime() - deviceCapturedAt.getTime();
  const clockSkewMinutes = Math.round(Math.abs(diffMs) / 60000);
  const syncDelayHours = Number((Math.max(0, diffMs) / 3600000).toFixed(2));

  // Flag if phone clock is >5 minutes ahead of server time (future-dated / tampered)
  const clockSuspiciousFlag = diffMs < -5 * 60 * 1000;
  // Flag if synced >24 hours after inspection was captured offline
  const lateSyncFlag = diffMs > 24 * 3600 * 1000;

  return {
    clockSkewMinutes,
    clockSuspiciousFlag,
    syncDelayHours,
    lateSyncFlag,
  };
}

/**
 * Computes deadline skipping Sundays and database holidays (Variant C)
 * and defaults to 2 working days (48 working hours).
 */
export function calculateWorkingDayDeadline(
  submittedAt: Date,
  holidayDates: string[] = [],
  workingDays = 2
): Date {
  const holidaySet = new Set(holidayDates);
  const cursor = new Date(submittedAt.getTime());
  let remaining = workingDays;

  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = cursor.getUTCDay(); // 0 = Sunday
    const isoDate = cursor.toISOString().slice(0, 10);
    if (day !== 0 && !holidaySet.has(isoDate)) {
      remaining -= 1;
    }
  }
  return cursor;
}

export function isRFIOverdue(
  status: RFIStatus,
  submittedAt: Date | undefined,
  deadlineAt: Date | undefined,
  now: Date = new Date()
): boolean {
  if (status !== 'Submitted' || !submittedAt) return false;
  const effectiveDeadline =
    deadlineAt ?? new Date(submittedAt.getTime() + 48 * 3600 * 1000);
  return now.getTime() > effectiveDeadline.getTime();
}

export interface ConflictInput {
  currentRfiStatus: RFIStatus;
  currentRfiVersion: number;
  clientRfiVersion: number;
  incomingDecision: InspectionDecision;
}

export interface ConflictResult {
  conflictDetected: boolean;
  finalRfiStatus: RFIStatus;
  resolutionCode:
    | 'NONE'
    | 'REJECTION_WINS_OVER_APPROVAL'
    | 'REJECTION_PRESERVED'
    | 'CONTRACTOR_EDITED_OFFLINE'
    | 'DUPLICATE_APPROVAL_PRESERVED';
  resolutionMessage?: string;
}

/**
 * Conflict Rule (Variant A + Contractor Concurrent Edit):
 * 1. If two engineers act offline on the same RFI, Rejection ALWAYS wins over Approval regardless of order.
 * 2. If the contractor edited the RFI while the engineer was offline (version mismatch), the conflict is flagged
 *    and logged in the audit trail while preserving the inspection outcome.
 */
export function resolveInspectionConflict(input: ConflictInput): ConflictResult {
  const { currentRfiStatus, currentRfiVersion, clientRfiVersion, incomingDecision } = input;
  const versionMismatch = clientRfiVersion < currentRfiVersion;
  const versionNote = versionMismatch
    ? ` Also detected contractor edit (v${clientRfiVersion} -> v${currentRfiVersion}) while offline.`
    : '';

  if (currentRfiStatus === 'Approved' && incomingDecision === 'Rejected') {
    return {
      conflictDetected: true,
      finalRfiStatus: 'Rejected',
      resolutionCode: 'REJECTION_WINS_OVER_APPROVAL',
      resolutionMessage:
        'Conflict detected: RFI was previously Approved, but incoming offline Rejection overrides Approval (Rejection always wins).' +
        versionNote,
    };
  }

  if (currentRfiStatus === 'Rejected' && incomingDecision === 'Approved') {
    return {
      conflictDetected: true,
      finalRfiStatus: 'Rejected',
      resolutionCode: 'REJECTION_PRESERVED',
      resolutionMessage:
        'Conflict detected: RFI is already Rejected. Incoming Approval was ignored because Rejection always wins.' +
        versionNote,
    };
  }

  if (currentRfiStatus === 'Rejected' && incomingDecision === 'Rejected') {
    return {
      conflictDetected: true,
      finalRfiStatus: 'Rejected',
      resolutionCode: 'REJECTION_PRESERVED',
      resolutionMessage:
        'Concurrent inspection detected: RFI remains Rejected.' + versionNote,
    };
  }

  if (currentRfiStatus === 'Approved' && incomingDecision === 'Approved') {
    return {
      conflictDetected: true,
      finalRfiStatus: 'Approved',
      resolutionCode: 'DUPLICATE_APPROVAL_PRESERVED',
      resolutionMessage:
        'Concurrent inspection detected: Another engineer already approved this RFI.' +
        versionNote,
    };
  }

  if (versionMismatch) {
    return {
      conflictDetected: true,
      finalRfiStatus: incomingDecision,
      resolutionCode: 'CONTRACTOR_EDITED_OFFLINE',
      resolutionMessage: `Contractor edited RFI (v${clientRfiVersion} -> v${currentRfiVersion}) while engineer was offline. Inspection decision recorded and flagged for review.`,
    };
  }

  return {
    conflictDetected: false,
    finalRfiStatus: incomingDecision,
    resolutionCode: 'NONE',
  };
}

const ALLOWED_TRANSITIONS: Record<RFIStatus, RFIStatus[]> = {
  Draft: ['Submitted'],
  Submitted: ['Inspected', 'Approved', 'Rejected'],
  Inspected: ['Approved', 'Rejected'],
  Approved: ['Rejected'], // Allowed only via conflict resolution (Rejection wins)
  Rejected: ['Submitted'], // Corrected & resubmitted (up to max 2 resubmissions)
};

export function canTransitionStatus(from: RFIStatus, to: RFIStatus): boolean {
  if (from === to) return true;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canResubmitRfi(
  status: RFIStatus,
  resubmissionCount: number,
  closedPermanently: boolean
): { allowed: boolean; reason?: string } {
  if (closedPermanently || resubmissionCount >= 2) {
    return {
      allowed: false,
      reason: 'Maximum of 2 resubmissions reached. Third rejection closes this RFI permanently.',
    };
  }
  if (status !== 'Rejected' && status !== 'Draft') {
    return {
      allowed: false,
      reason: `Cannot submit/resubmit RFI from status "${status}".`,
    };
  }
  return { allowed: true };
}
