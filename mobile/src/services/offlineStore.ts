import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import type { RFIItem } from '../data/mockData';

export const STORAGE_KEYS = {
  AUTH_TOKEN: '@siteinspect/auth_token',
  AUTH_USER: '@siteinspect/auth_user',
  CACHED_RFIS: '@siteinspect/cached_rfis',
  SYNC_QUEUE: '@siteinspect/sync_queue',
  SYNC_HISTORY: '@siteinspect/sync_history',
  DRAFTS_PREFIX: '@siteinspect/draft_',
  PREFERENCES: '@siteinspect/preferences',
};

export interface AppPreferences {
  autoSync: boolean;
  wifiOnly: boolean;
  syncIntervalMinutes: 15 | 30 | 60;
  conflictNotifications: boolean;
  gnssThresholdMeters: 5 | 10 | 25;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  autoSync: true,
  wifiOnly: false,
  syncIntervalMinutes: 15,
  conflictNotifications: true,
  gnssThresholdMeters: 10,
};

export interface CachedUserProfile {
  id?: string;
  name?: string;
  email?: string;
  code?: string;
  phone?: string;
  role?: string;
}

export interface DetailedStorageInfo {
  availableGb: number;
  totalGb: number;
  lowStorageWarning: boolean;
  cacheBytes: number;
  mediaBytes: number;
  mediaFileCount: number;
}

export interface OfflinePhotoRecord {
  clientPhotoId: string;
  localUri: string;
  filename: string;
  chainageTag: string;
  timeLabel: string;
  label: string;
  sizeBytes?: number;
}

export interface OfflineSyncInspectionPayload {
  clientInspectionId: string;
  rfiCode: string;
  clientRfiVersion: number;
  notes: string;
  decision: 'Approved' | 'Rejected';
  rejectionReason?: string;
  deviceCapturedAt: string;
  gps: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    deviationReason?: string;
  };
  photos: OfflinePhotoRecord[];
}

export interface InspectionDraft {
  rfiId: string;
  notes: string;
  photos: OfflinePhotoRecord[];
  gps: {
    lat: number;
    lng: number;
    accuracyMeters: number;
  };
  updatedAt: string;
}

export interface SyncHistoryEntry {
  id: string;
  time: string;
  desc: string;
  conflictNote?: string;
}

/**
 * Resizes photo before saving (for 2 GB RAM phones) and writes it as a real file
 * in the app's document directory (not inside AsyncStorage/SQLite).
 */
export async function compressAndSavePhotoToDisk(
  sourceUri: string,
  clientPhotoId: string
): Promise<{ localUri: string; sizeBytes?: number }> {
  try {
    const manipulated = await manipulateAsync(
      sourceUri,
      [{ resize: { width: 1280 } }],
      { compress: 0.78, format: SaveFormat.JPEG }
    );

    const photosDir = new Directory(Paths.document, 'site-photos');
    if (!photosDir.exists) {
      photosDir.create({ intermediates: true, idempotent: true });
    }

    const destFile = new File(photosDir, `${clientPhotoId}.jpg`);
    const srcFile = new File(manipulated.uri);
    if (srcFile.exists) {
      await srcFile.copy(destFile, { overwrite: true });
      if (destFile.exists && (destFile.size ?? 1) > 0) {
        try {
          srcFile.delete();
        } catch {
          // Non-fatal temp cache cleanup
        }
        return { localUri: destFile.uri, sizeBytes: destFile.size ?? undefined };
      }
    }
    return { localUri: manipulated.uri };
  } catch {
    return { localUri: sourceUri };
  }
}

export function getStorageHealth(): {
  availableGb: number;
  totalGb: number;
  lowStorageWarning: boolean;
} {
  try {
    const avail = Paths.availableDiskSpace || 0;
    const total = Paths.totalDiskSpace || 0;
    const availableGb = Number((avail / 1024 ** 3).toFixed(1));
    const totalGb = Number((total / 1024 ** 3).toFixed(1));
    // Warn if less than 250 MB free
    const lowStorageWarning = avail > 0 && avail < 250 * 1024 * 1024;
    return { availableGb, totalGb, lowStorageWarning };
  } catch {
    return { availableGb: 0, totalGb: 0, lowStorageWarning: false };
  }
}

export async function getDetailedStorageUsage(): Promise<DetailedStorageInfo> {
  const base = getStorageHealth();
  let cacheBytes = 0;
  let mediaBytes = 0;
  let mediaFileCount = 0;

  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const appKeys = allKeys.filter((k) => k.startsWith('@siteinspect'));
    if (appKeys.length > 0) {
      const pairs = await AsyncStorage.multiGet(appKeys);
      for (const [k, v] of pairs) {
        cacheBytes += k.length + (v ? v.length : 0);
      }
    }
  } catch {
    // Non-fatal
  }

  try {
    const photosDir = new Directory(Paths.document, 'site-photos');
    if (photosDir.exists) {
      for (const entry of photosDir.list()) {
        if (entry instanceof File) {
          mediaFileCount += 1;
          mediaBytes += entry.size ?? 0;
        }
      }
    }
  } catch {
    // Non-fatal
  }

  return {
    ...base,
    cacheBytes,
    mediaBytes,
    mediaFileCount,
  };
}

export async function loadPreferences(): Promise<AppPreferences> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.PREFERENCES);
    if (!raw) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...(JSON.parse(raw) as Partial<AppPreferences>) };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(prefs: AppPreferences): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(prefs));
}

export async function loadCachedUserProfile(): Promise<CachedUserProfile | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_USER);
    return raw ? (JSON.parse(raw) as CachedUserProfile) : null;
  } catch {
    return null;
  }
}

export async function saveCachedRFIs(rfis: RFIItem[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.CACHED_RFIS, JSON.stringify(rfis));
}

export async function loadCachedRFIs(): Promise<RFIItem[] | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.CACHED_RFIS);
  return raw ? (JSON.parse(raw) as RFIItem[]) : null;
}

export async function saveInspectionDraft(draft: InspectionDraft): Promise<void> {
  await AsyncStorage.setItem(
    `${STORAGE_KEYS.DRAFTS_PREFIX}${draft.rfiId}`,
    JSON.stringify(draft)
  );
}

export async function loadInspectionDraft(rfiId: string): Promise<InspectionDraft | null> {
  const raw = await AsyncStorage.getItem(`${STORAGE_KEYS.DRAFTS_PREFIX}${rfiId}`);
  return raw ? (JSON.parse(raw) as InspectionDraft) : null;
}

export async function clearInspectionDraft(rfiId: string): Promise<void> {
  await AsyncStorage.removeItem(`${STORAGE_KEYS.DRAFTS_PREFIX}${rfiId}`).catch(() => {});
}

export function localPhotoExists(uri: string): boolean {
  if (!uri) return false;
  if (!uri.startsWith('file://')) return true;
  try {
    const f = new File(uri);
    return f.exists && (f.size === null || f.size > 0);
  } catch {
    return false;
  }
}

export async function loadSyncQueue(): Promise<OfflineSyncInspectionPayload[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.SYNC_QUEUE);
  return raw ? (JSON.parse(raw) as OfflineSyncInspectionPayload[]) : [];
}

export async function saveSyncQueue(queue: OfflineSyncInspectionPayload[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.SYNC_QUEUE, JSON.stringify(queue));
}

export async function enqueueOfflineInspection(
  item: OfflineSyncInspectionPayload
): Promise<OfflineSyncInspectionPayload[]> {
  const current = await loadSyncQueue();
  const exists = current.some((q) => q.clientInspectionId === item.clientInspectionId);
  const next = exists ? current : [...current, item];
  await saveSyncQueue(next);
  return next;
}

export async function loadSyncHistory(): Promise<SyncHistoryEntry[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.SYNC_HISTORY);
  return raw ? (JSON.parse(raw) as SyncHistoryEntry[]) : [];
}

export async function appendSyncHistory(entry: SyncHistoryEntry): Promise<SyncHistoryEntry[]> {
  const current = await loadSyncHistory();
  const next = [entry, ...current].slice(0, 20);
  await AsyncStorage.setItem(STORAGE_KEYS.SYNC_HISTORY, JSON.stringify(next));
  return next;
}

/**
 * Deletes compressed local photo files from phone disk once the inspection
 * has synced cleanly, preventing storage bloat on 2 GB RAM devices.
 */
export function cleanupSyncedPhotos(photos: OfflinePhotoRecord[]): void {
  for (const photo of photos) {
    if (!photo.localUri.startsWith('file://')) continue;
    try {
      const f = new File(photo.localUri);
      if (f.exists) {
        f.delete();
      }
    } catch {
      // Non-fatal cleanup failure
    }
  }
}
