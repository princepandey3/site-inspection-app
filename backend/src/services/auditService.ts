import { Types } from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';

export interface AuditParams {
  entityType: 'RFI' | 'Inspection' | 'Photo' | 'User';
  entityId: string;
  rfiId?: Types.ObjectId | string;
  rfiCode?: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  field?: string;
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: Record<string, unknown>;
}

export async function recordAudit(params: AuditParams) {
  return AuditLog.create({
    ...params,
    rfiId: params.rfiId ? new Types.ObjectId(String(params.rfiId)) : undefined,
  });
}
