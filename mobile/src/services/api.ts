import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ContractorPhotoItem, RFIItem } from '../data/mockData';
import {
  STORAGE_KEYS,
  type OfflineSyncInspectionPayload,
} from './offlineStore';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api';

let memoryToken: string | null = null;

export async function setMobileAuthToken(token: string | null) {
  memoryToken = token;
  if (token) {
    await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
  } else {
    await AsyncStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
  }
}

export async function loadMobileAuthToken(): Promise<string | null> {
  if (memoryToken) return memoryToken;
  memoryToken = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  return memoryToken;
}

export class ApiHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function mobileFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await loadMobileAuthToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new ApiHttpError(data.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export function resolveMobileAssetUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('/uploads')) {
    return `${API_BASE.replace(/\/api$/, '')}${url}`;
  }
  return url;
}

function mapBackendRfiToMobile(raw: Record<string, unknown>): RFIItem {
  const start = String(raw.chainageFrom || '2+000');
  const end = String(raw.chainageTo || '2+500');
  const submitted = raw.submittedAt
    ? new Date(String(raw.submittedAt)).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Today';

  const rawPhotos = Array.isArray(raw.contractorPhotos)
    ? (raw.contractorPhotos as Array<Record<string, unknown>>)
    : [];
  const contractorPhotos: ContractorPhotoItem[] = rawPhotos.map((p, idx) => ({
    clientPhotoId: String(p.clientPhotoId || `cphoto-${idx}`),
    filename: String(p.filename || `photo_${idx + 1}.jpg`),
    url: resolveMobileAssetUrl(String(p.url || '')),
    caption: p.caption ? String(p.caption) : undefined,
    chainageTag: p.chainageTag ? String(p.chainageTag) : undefined,
  }));

  return {
    id: String(raw.rfiCode || raw.id),
    title: String(raw.layer || 'Site Inspection'),
    section: String(raw.packageName || 'NH-44 Corridor'),
    projectName: raw.projectName ? String(raw.projectName) : undefined,
    chainage: `CH ${start} - ${end}`,
    lengthMetres: raw.lengthMetres !== undefined ? Number(raw.lengthMetres) : undefined,
    status: (raw.effectiveStatus || raw.status || 'Submitted') as RFIItem['status'],
    timeLabel: submitted,
    dueLabel: raw.isOverdue ? 'Overdue • >48h since submission' : undefined,
    contractor: String(raw.contractorName || 'ABC Contractors Ltd.'),
    layer: String(raw.layer || 'Subgrade'),
    inspector: String(raw.assignedEngineerName || 'Rahul Sharma'),
    description: String(raw.description || ''),
    version: Number(raw.version || 1),
    targetLat: Number(raw.targetLat || 28.6139),
    targetLng: Number(raw.targetLng || 77.209),
    contractorPhotos,
  };
}

export async function loginEngineer(email: string, password: string) {
  const data = await mobileFetch<{ token: string; user: Record<string, unknown> }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  await setMobileAuthToken(data.token);
  await AsyncStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(data.user));
  return data;
}

export async function fetchAssignedRFIsFromBackend(): Promise<RFIItem[]> {
  const data = await mobileFetch<{ rfis: Record<string, unknown>[] }>('/rfis');
  return data.rfis.map(mapBackendRfiToMobile);
}

export async function fetchMobileRFIDetail(rfiCode: string): Promise<RFIItem | null> {
  const data = await mobileFetch<{ rfi: Record<string, unknown> }>(
    `/rfis/${encodeURIComponent(rfiCode)}`
  );
  return data.rfi ? mapBackendRfiToMobile(data.rfi) : null;
}

export async function fetchEngineerDashboardFromBackend() {
  return mobileFetch<{
    total: number;
    pending: number;
    overdue: number;
    completed: number;
    overduePerEngineer: Record<string, number>;
  }>('/dashboard/engineer');
}

export async function savePushTokenToBackend(pushToken: string): Promise<void> {
  await mobileFetch('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({ pushToken }),
  });
}

export async function syncSingleInspection(item: OfflineSyncInspectionPayload): Promise<{
  clientInspectionId: string;
  deduplicated: boolean;
  conflictResolution?: string;
}> {
  const inspRes = await mobileFetch<{
    inspection: { _id: string };
    deduplicated: boolean;
    conflict?: { detected: boolean; resolution?: string };
  }>('/sync/inspections', {
    method: 'POST',
    body: JSON.stringify(item),
  });

  for (const photo of item.photos) {
    if (photo.localUri.startsWith('file://')) {
      const formData = new FormData();
      formData.append('clientPhotoId', photo.clientPhotoId);
      formData.append('chainageTag', photo.chainageTag);
      formData.append('label', photo.label);
      formData.append('photo', {
        uri: photo.localUri,
        name: photo.filename,
        type: 'image/jpeg',
      } as unknown as Blob);

      await mobileFetch(`/sync/inspections/${item.clientInspectionId}/photos`, {
        method: 'POST',
        body: formData,
      });
    } else {
      await mobileFetch(`/sync/inspections/${item.clientInspectionId}/photos`, {
        method: 'POST',
        body: JSON.stringify({
          clientPhotoId: photo.clientPhotoId,
          filename: photo.filename,
          url: photo.localUri,
          chainageTag: photo.chainageTag,
          label: photo.label,
        }),
      });
    }
  }

  return {
    clientInspectionId: item.clientInspectionId,
    deduplicated: inspRes.deduplicated,
    conflictResolution: inspRes.conflict?.detected ? inspRes.conflict.resolution : undefined,
  };
}
