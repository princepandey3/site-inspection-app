import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { uploadAsync, FileSystemUploadType } from 'expo-file-system/legacy';
import type { ContractorPhotoItem, EngineerPhotoItem, RFIItem } from '../data/mockData';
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
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = { error: text || `Request failed (${res.status})` };
  }
  if (!res.ok) {
    throw new ApiHttpError(
      String(data.error || `Request failed (${res.status})`),
      res.status
    );
  }
  return data as T;
}

export function resolveMobileAssetUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('/')) {
    return `${API_BASE.replace(/\/api$/, '')}${url}`;
  }
  return url;
}

function dedupePhotosById<T extends { clientPhotoId: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.clientPhotoId)) return false;
    seen.add(item.clientPhotoId);
    return true;
  });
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
  const contractorPhotos: ContractorPhotoItem[] = dedupePhotosById(
    rawPhotos.map((p, idx) => ({
      clientPhotoId: String(p.clientPhotoId || `cphoto-${idx}`),
      filename: String(p.filename || `photo_${idx + 1}.jpg`),
      url: resolveMobileAssetUrl(String(p.url || '')),
      caption: p.caption ? String(p.caption) : undefined,
      chainageTag: p.chainageTag ? String(p.chainageTag) : undefined,
    }))
  );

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
  const data = await mobileFetch<{
    rfi: Record<string, unknown>;
    conflictResolution?: string | null;
    latestInspection?: {
      notes?: string;
      rejectionReason?: string;
      conflictResolution?: string;
      photos?: Array<Record<string, unknown>>;
    } | null;
  }>(`/rfis/${encodeURIComponent(rfiCode)}`);
  if (!data.rfi) return null;
  const mapped = mapBackendRfiToMobile(data.rfi);
  const conflictNote =
    data.conflictResolution || data.latestInspection?.conflictResolution || undefined;
  const rawEngPhotos = Array.isArray(data.latestInspection?.photos)
    ? data.latestInspection!.photos!
    : [];
  const engineerPhotos: EngineerPhotoItem[] = dedupePhotosById(
    rawEngPhotos.map((p, idx) => ({
      clientPhotoId: String(p.clientPhotoId || `ephoto-${idx}`),
      filename: String(p.filename || `inspection_${idx + 1}.jpg`),
      url: resolveMobileAssetUrl(String(p.url || '')),
      chainageTag: p.chainageTag ? String(p.chainageTag) : undefined,
      label: p.label ? String(p.label) : undefined,
      uploadedAt: p.uploadedAt ? String(p.uploadedAt) : undefined,
    }))
  );
  return {
    ...mapped,
    conflictResolution: conflictNote,
    rejectionReason: data.latestInspection?.rejectionReason || undefined,
    inspectionNotes: data.latestInspection?.notes || undefined,
    engineerPhotos,
  };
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

export async function updateMobileProfileOnBackend(payload: {
  phone?: string;
}): Promise<Record<string, unknown> | null> {
  const data = await mobileFetch<{ user?: Record<string, unknown> }>('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  if (data.user) {
    await AsyncStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(data.user));
    return data.user;
  }
  return null;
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

  const token = await loadMobileAuthToken();

  for (const photo of item.photos) {
    const isLocalUri =
      photo.localUri.startsWith('file://') || photo.localUri.startsWith('content://');

    if (isLocalUri) {
      let localExists = true;
      if (photo.localUri.startsWith('file://')) {
        try {
          localExists = new File(photo.localUri).exists;
        } catch {
          localExists = false;
        }
      }

      if (localExists) {
        const uploadRes = await uploadAsync(
          `${API_BASE}/sync/inspections/${encodeURIComponent(item.clientInspectionId)}/photos`,
          photo.localUri,
          {
            httpMethod: 'POST',
            uploadType: FileSystemUploadType.MULTIPART,
            fieldName: 'photo',
            mimeType: 'image/jpeg',
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            parameters: {
              clientPhotoId: photo.clientPhotoId,
              chainageTag: photo.chainageTag,
              label: photo.label,
            },
          }
        );

        if (uploadRes.status < 200 || uploadRes.status >= 300) {
          let errMsg = `Photo upload failed (${uploadRes.status})`;
          try {
            const parsed = JSON.parse(uploadRes.body) as { error?: string };
            if (parsed.error) errMsg = parsed.error;
          } catch {
            // keep HTTP status error
          }
          throw new ApiHttpError(errMsg, uploadRes.status);
        }
        continue;
      }
    }

    await mobileFetch(
      `/sync/inspections/${encodeURIComponent(item.clientInspectionId)}/photos`,
      {
        method: 'POST',
        body: JSON.stringify({
          clientPhotoId: photo.clientPhotoId,
          filename: photo.filename,
          url: photo.localUri.startsWith('http') ? photo.localUri : `/uploads/${photo.filename}`,
          chainageTag: photo.chainageTag,
          label: photo.label,
        }),
      }
    );
  }

  return {
    clientInspectionId: item.clientInspectionId,
    deduplicated: inspRes.deduplicated,
    conflictResolution: inspRes.conflict?.detected ? inspRes.conflict.resolution : undefined,
  };
}
