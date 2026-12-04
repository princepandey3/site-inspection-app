import type { ContractorRFI } from '../data/mockData';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const TOKEN_KEY = 'siteinspect_contractor_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function mapBackendRfi(raw: Record<string, unknown>): ContractorRFI {
  const start = String(raw.chainageFrom || '2+000');
  const end = String(raw.chainageTo || '2+500');
  const layer = String(raw.layer || 'Subgrade');
  const layerShort = layer.match(/\(([^)]+)\)/)?.[1] || layer;
  const submittedAt = raw.submittedAt
    ? new Date(String(raw.submittedAt)).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';
  const updatedAt = raw.updatedAt
    ? new Date(String(raw.updatedAt)).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '02 Dec 2026';

  return {
    id: String(raw.rfiCode || raw.id),
    packageName: String(raw.packageName || 'NH-44 Pkg 3'),
    projectName: String(raw.projectName || 'NH-44 Four-Laning & Bypass Corridor'),
    layer,
    layerShort,
    startChainage: start,
    endChainage: end,
    startKm: `${start.replace('+', '.')} km`,
    endKm: `${end.replace('+', '.')} km`,
    lengthMetres: Number(raw.lengthMetres || 500),
    submittedDate: submittedAt,
    updatedDate: updatedAt,
    status: (raw.effectiveStatus || raw.status || 'Submitted') as ContractorRFI['status'],
    description: String(raw.description || ''),
    assignedEngineer: String(raw.assignedEngineerName || 'Er. R. Kulkarni'),
  };
}

export async function loginContractor(email: string, password: string) {
  const data = await apiFetch<{ token: string; user: Record<string, unknown> }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(data.token);
  return data;
}

export async function fetchRFIsFromBackend(): Promise<ContractorRFI[]> {
  const data = await apiFetch<{ rfis: Record<string, unknown>[] }>('/rfis');
  return data.rfis.map(mapBackendRfi);
}

export async function createRFIOnBackend(payload: {
  projectName: string;
  packageName: string;
  chainageFrom: string;
  chainageTo: string;
  layer: string;
  description: string;
  remarks?: string;
  status: 'Draft' | 'Submitted';
  targetLat?: number;
  targetLng?: number;
}): Promise<ContractorRFI> {
  const data = await apiFetch<{ rfi: Record<string, unknown> }>('/rfis', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return mapBackendRfi(data.rfi);
}

export async function fetchAuditLogsFromBackend(rfiCode?: string) {
  const qs = rfiCode ? `?rfiCode=${encodeURIComponent(rfiCode)}` : '';
  return apiFetch<{ logs: BackendAuditLog[] }>(`/audit${qs}`);
}

export interface BackendAuditLog {
  _id?: string;
  action: string;
  actorName: string;
  actorRole: string;
  createdAt: string;
  field?: string;
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: Record<string, unknown>;
}

export interface BackendInspectionSummary {
  _id?: string;
  inspectorName?: string;
  decision: 'Approved' | 'Rejected';
  rejectionReason?: string;
  notes?: string;
  conflictDetected?: boolean;
  conflictResolution?: string;
  serverReceivedAt?: string;
  deviceCapturedAt?: string;
  clockSuspiciousFlag?: boolean;
  clockSkewMinutes?: number;
  lateSyncFlag?: boolean;
  syncDelayHours?: number;
  gps?: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    distanceFromTargetMeters: number;
    outOfBoundsFlag: boolean;
    deviationReason?: string;
  };
  photos?: Array<{ filename: string; url?: string; chainageTag?: string; label?: string }>;
}

export interface ContractorDashboardMetrics {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  overdue: number;
}

export interface BackendContractorPhoto {
  clientPhotoId: string;
  filename: string;
  url: string;
  caption?: string;
  chainageTag?: string;
}

export function resolveAssetUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('/')) {
    return `${API_BASE.replace(/\/api$/, '')}${url}`;
  }
  return url;
}

export async function uploadRFIPhotoOnBackend(
  rfiCode: string,
  file: File,
  clientPhotoId: string,
  chainageTag?: string,
  caption?: string
): Promise<BackendContractorPhoto> {
  const token = getAuthToken();
  const formData = new FormData();
  formData.append('clientPhotoId', clientPhotoId);
  if (chainageTag) formData.append('chainageTag', chainageTag);
  if (caption) formData.append('caption', caption);
  formData.append('photo', file, file.name);

  const res = await fetch(`${API_BASE}/rfis/${encodeURIComponent(rfiCode)}/photos`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Photo upload failed (${res.status})`);
  }
  return data.photo as BackendContractorPhoto;
}

export async function fetchRFIDetailsFromBackend(idOrCode: string): Promise<{
  rfi: ContractorRFI;
  version: number;
  closedPermanently: boolean;
  resubmissionCount: number;
  conflictResolution: string | null;
  contractorPhotos: BackendContractorPhoto[];
  latestInspection: BackendInspectionSummary | null;
  auditLogs: BackendAuditLog[];
}> {
  const data = await apiFetch<{
    rfi: Record<string, unknown>;
    conflictResolution?: string | null;
    latestInspection: BackendInspectionSummary | null;
    auditLogs: BackendAuditLog[];
  }>(`/rfis/${encodeURIComponent(idOrCode)}`);
  return {
    rfi: mapBackendRfi(data.rfi),
    version: Number(data.rfi.version || 1),
    closedPermanently: Boolean(data.rfi.closedPermanently),
    resubmissionCount: Number(data.rfi.resubmissionCount || 0),
    conflictResolution:
      data.conflictResolution || data.latestInspection?.conflictResolution || null,
    contractorPhotos: Array.isArray(data.rfi.contractorPhotos)
      ? (data.rfi.contractorPhotos as BackendContractorPhoto[])
      : [],
    latestInspection: data.latestInspection,
    auditLogs: data.auditLogs || [],
  };
}

export async function updateRFIOnBackend(
  idOrCode: string,
  payload: {
    packageName?: string;
    chainageFrom?: string;
    chainageTo?: string;
    layer?: string;
    description?: string;
    remarks?: string;
  }
): Promise<ContractorRFI> {
  const data = await apiFetch<{ rfi: Record<string, unknown> }>(
    `/rfis/${encodeURIComponent(idOrCode)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
  return mapBackendRfi(data.rfi);
}

export async function resubmitRFIOnBackend(idOrCode: string): Promise<ContractorRFI> {
  const data = await apiFetch<{ rfi: Record<string, unknown> }>(
    `/rfis/${encodeURIComponent(idOrCode)}/submit`,
    {
      method: 'POST',
    }
  );
  return mapBackendRfi(data.rfi);
}

export async function fetchContractorDashboardFromBackend(): Promise<ContractorDashboardMetrics> {
  return apiFetch<ContractorDashboardMetrics>('/dashboard/contractor');
}

export async function fetchCurrentUserFromBackend() {
  return apiFetch<{ user: Record<string, unknown> }>('/auth/me');
}

export async function updateProfileOnBackend(payload: { phone?: string; address?: string }) {
  return apiFetch<{ user: Record<string, unknown> }>('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function changePasswordOnBackend(currentPassword: string, newPassword: string) {
  return apiFetch<{ message: string }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
