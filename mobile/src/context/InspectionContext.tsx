import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import { MOCK_RFIS, type RFIItem } from '../data/mockData';
import {
  STORAGE_KEYS,
  appendSyncHistory,
  cleanupSyncedPhotos,
  enqueueOfflineInspection,
  getStorageHealth,
  loadCachedRFIs,
  loadSyncHistory,
  loadSyncQueue,
  saveCachedRFIs,
  saveSyncQueue,
  type OfflineSyncInspectionPayload,
  type SyncHistoryEntry,
} from '../services/offlineStore';
import {
  ApiHttpError,
  fetchAssignedRFIsFromBackend,
  loadMobileAuthToken,
  loginEngineer,
  setMobileAuthToken,
  syncSingleInspection,
} from '../services/api';
import { registerBackgroundSyncTask } from '../services/backgroundSync';
import { registerPushTokenWithBackend } from '../services/notifications';

interface InspectionContextValue {
  rfis: RFIItem[];
  syncQueue: OfflineSyncInspectionPayload[];
  syncHistory: SyncHistoryEntry[];
  isOnline: boolean;
  isSyncing: boolean;
  storageInfo: { availableGb: number; totalGb: number; lowStorageWarning: boolean };
  refreshRFIs: () => Promise<void>;
  saveInspectionOffline: (payload: OfflineSyncInspectionPayload) => Promise<void>;
  syncAllPending: () => Promise<{
    syncedCount: number;
    conflictMessage?: string;
    errorMessage?: string;
  }>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const InspectionContext = createContext<InspectionContextValue | null>(null);

export function InspectionProvider({ children }: { children: React.ReactNode }) {
  const [rfis, setRfis] = useState<RFIItem[]>(MOCK_RFIS);
  const [syncQueue, setSyncQueue] = useState<OfflineSyncInspectionPayload[]>([]);
  const [syncHistory, setSyncHistory] = useState<SyncHistoryEntry[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [storageInfo] = useState(() => getStorageHealth());
  const syncPromiseRef = useRef<Promise<{
    syncedCount: number;
    conflictMessage?: string;
    errorMessage?: string;
  }> | null>(null);

  const refreshRFIs = useCallback(async () => {
    try {
      const token = await loadMobileAuthToken();
      if (!token) return;
      const remote = await fetchAssignedRFIsFromBackend();
      if (remote.length > 0) {
        setRfis(remote);
        await saveCachedRFIs(remote);
      }
    } catch {
      // Offline: stay on locally cached RFIs
    }
  }, []);

  const syncAllPending = useCallback(async () => {
    if (syncPromiseRef.current) {
      return syncPromiseRef.current;
    }

    const runner = async (): Promise<{
      syncedCount: number;
      conflictMessage?: string;
      errorMessage?: string;
    }> => {
      const currentQueue = await loadSyncQueue();
      if (currentQueue.length === 0) {
        return { syncedCount: 0 };
      }

      setIsSyncing(true);
      const remaining: OfflineSyncInspectionPayload[] = [];
      let syncedCount = 0;
      let conflictMessage: string | undefined;
      let errorMessage: string | undefined;

      try {
        for (const item of currentQueue) {
          try {
            const res = await syncSingleInspection(item);
            cleanupSyncedPhotos(item.photos);
            syncedCount += 1;
            if (res.conflictResolution) {
              conflictMessage = res.conflictResolution;
            }
          } catch (err) {
            errorMessage = (err as Error).message || 'Network or server error';
            remaining.push(item);
          }
        }

        await saveSyncQueue(remaining);
        setSyncQueue(remaining);

        if (syncedCount > 0) {
          const entry: SyncHistoryEntry = {
            id: `Batch #${Math.floor(1043 + Math.random() * 50)}`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            desc: `${syncedCount} inspection record(s) synced safely`,
            conflictNote: conflictMessage,
          };
          const nextHist = await appendSyncHistory(entry);
          setSyncHistory(nextHist);
          await refreshRFIs();
        }
      } finally {
        setIsSyncing(false);
        syncPromiseRef.current = null;
      }

      return { syncedCount, conflictMessage, errorMessage };
    };

    syncPromiseRef.current = runner();
    return syncPromiseRef.current;
  }, [refreshRFIs]);

  // Hydrate persisted offline state on app launch (survives force-close & restart)
  useEffect(() => {
    (async () => {
      const [cached, queue, history] = await Promise.all([
        loadCachedRFIs(),
        loadSyncQueue(),
        loadSyncHistory(),
      ]);
      if (cached && cached.length > 0) setRfis(cached);
      setSyncQueue(queue);
      setSyncHistory(history);

      const net = await Network.getNetworkStateAsync();
      const connected = Boolean(net.isConnected && net.isInternetReachable !== false);
      setIsOnline(connected);
      await registerBackgroundSyncTask();
      if (connected) {
        await refreshRFIs();
        await registerPushTokenWithBackend();
        if (queue.length > 0) {
          await syncAllPending();
        }
      }
    })();
  }, [refreshRFIs, syncAllPending]);

  // Auto-sync whenever connectivity returns
  useEffect(() => {
    const sub = Network.addNetworkStateListener((state) => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(connected);
      if (connected) {
        syncAllPending().catch(() => {});
        refreshRFIs().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [syncAllPending, refreshRFIs]);

  // Refresh assigned RFIs and retry pending sync when app returns to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && isOnline) {
        refreshRFIs().catch(() => {});
        syncAllPending().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [isOnline, refreshRFIs, syncAllPending]);

  const saveInspectionOffline = useCallback(
    async (payload: OfflineSyncInspectionPayload) => {
      const updatedQueue = await enqueueOfflineInspection(payload);
      setSyncQueue(updatedQueue);
      setRfis((prev) =>
        prev.map((r) => (r.id === payload.rfiCode ? { ...r, status: payload.decision } : r))
      );
      try {
        const net = await Network.getNetworkStateAsync();
        const connected = Boolean(net.isConnected && net.isInternetReachable !== false);
        if (connected) {
          void syncAllPending();
        }
      } catch {
        // Keep in persistent offline queue
      }
    },
    [syncAllPending]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        await loginEngineer(email, password);
        await registerPushTokenWithBackend();
        await refreshRFIs();
      } catch (err) {
        // Server explicitly rejected credentials or request (e.g. 401 Invalid email or password)
        if (err instanceof ApiHttpError) {
          throw err;
        }

        // Network unreachable: only allow offline resume if same user already signed in earlier on device
        const cachedUserJson = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_USER);
        if (cachedUserJson) {
          const cachedUser = JSON.parse(cachedUserJson) as { email?: string };
          if (cachedUser.email?.toLowerCase() === email.trim().toLowerCase()) {
            return;
          }
        }
        throw new Error(
          'Unable to reach server. Check network connectivity or ensure your backend is running.'
        );
      }
    },
    [refreshRFIs]
  );

  const signOut = useCallback(async () => {
    await setMobileAuthToken(null);
  }, []);

  return (
    <InspectionContext.Provider
      value={{
        rfis,
        syncQueue,
        syncHistory,
        isOnline,
        isSyncing,
        storageInfo,
        refreshRFIs,
        saveInspectionOffline,
        syncAllPending,
        signIn,
        signOut,
      }}
    >
      {children}
    </InspectionContext.Provider>
  );
}

export function useInspectionStore() {
  const ctx = useContext(InspectionContext);
  if (!ctx) {
    throw new Error('useInspectionStore must be used inside InspectionProvider');
  }
  return ctx;
}
