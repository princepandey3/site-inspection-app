import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import * as Notifications from 'expo-notifications';
import { MOCK_RFIS, type RFIItem } from '../data/mockData';
import {
  DEFAULT_PREFERENCES,
  STORAGE_KEYS,
  appendSyncHistory,
  cleanupSyncedPhotos,
  clearInspectionDraft,
  enqueueOfflineInspection,
  getDetailedStorageUsage,
  getStorageHealth,
  loadCachedRFIs,
  loadCachedUserProfile,
  loadPreferences,
  loadSyncHistory,
  loadSyncQueue,
  saveCachedRFIs,
  savePreferences,
  saveSyncQueue,
  type AppPreferences,
  type CachedUserProfile,
  type DetailedStorageInfo,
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
  updateMobileProfileOnBackend,
} from '../services/api';
import { registerBackgroundSyncTask } from '../services/backgroundSync';
import { registerPushTokenWithBackend } from '../services/notifications';

interface InspectionContextValue {
  rfis: RFIItem[];
  syncQueue: OfflineSyncInspectionPayload[];
  syncHistory: SyncHistoryEntry[];
  userProfile: CachedUserProfile | null;
  preferences: AppPreferences;
  isOnline: boolean;
  isSyncing: boolean;
  storageInfo: DetailedStorageInfo;
  refreshRFIs: () => Promise<void>;
  refreshStorageInfo: () => Promise<void>;
  refreshConnectivity: () => Promise<boolean>;
  updatePreferences: (patch: Partial<AppPreferences>) => Promise<void>;
  updateUserPhone: (phone: string) => Promise<void>;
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
  const [userProfile, setUserProfile] = useState<CachedUserProfile | null>(null);
  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_PREFERENCES);
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [storageInfo, setStorageInfo] = useState<DetailedStorageInfo>(() => ({
    ...getStorageHealth(),
    cacheBytes: 0,
    mediaBytes: 0,
    mediaFileCount: 0,
  }));
  const prefsRef = useRef<AppPreferences>(DEFAULT_PREFERENCES);
  const syncPromiseRef = useRef<Promise<{
    syncedCount: number;
    conflictMessage?: string;
    errorMessage?: string;
  }> | null>(null);

  const refreshStorageInfo = useCallback(async () => {
    const detailed = await getDetailedStorageUsage();
    setStorageInfo(detailed);
  }, []);

  const updatePreferences = useCallback(async (patch: Partial<AppPreferences>) => {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPreferences(next);
    await savePreferences(next);
    if (patch.syncIntervalMinutes !== undefined) {
      await registerBackgroundSyncTask(patch.syncIntervalMinutes);
    }
  }, []);

  const updateUserPhone = useCallback(async (phone: string) => {
    const updated = await updateMobileProfileOnBackend({ phone });
    if (updated) {
      setUserProfile(updated as CachedUserProfile);
    } else {
      setUserProfile((prev) => ({ ...(prev ?? {}), phone }));
    }
  }, []);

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
      const conflictMessages: string[] = [];
      let conflictMessage: string | undefined;
      let errorMessage: string | undefined;

      try {
        for (const item of currentQueue) {
          try {
            const res = await syncSingleInspection(item);
            cleanupSyncedPhotos(item.photos);
            await clearInspectionDraft(item.rfiCode);
            syncedCount += 1;
            if (res.conflictResolution) {
              const labeled = `[${item.rfiCode}] ${res.conflictResolution}`;
              if (!conflictMessages.includes(labeled)) {
                conflictMessages.push(labeled);
              }
            }
          } catch (err) {
            errorMessage = (err as Error).message || 'Network or server error';
            remaining.push(item);
          }
        }

        conflictMessage =
          conflictMessages.length > 0 ? conflictMessages.join('\n') : undefined;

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
          await refreshStorageInfo();

          if (conflictMessage && prefsRef.current.conflictNotifications) {
            Notifications.scheduleNotificationAsync({
              content: {
                title: 'Sync Conflict Resolved',
                body: conflictMessage,
              },
              trigger: null,
            }).catch(() => {});
          }
        }
      } finally {
        setIsSyncing(false);
        syncPromiseRef.current = null;
      }

      return { syncedCount, conflictMessage, errorMessage };
    };

    syncPromiseRef.current = runner();
    return syncPromiseRef.current;
  }, [refreshRFIs, refreshStorageInfo]);

  const isNetworkConnected = useCallback((net: Network.NetworkState) => {
    return Boolean(net.isConnected && net.type !== Network.NetworkStateType.NONE);
  }, []);

  const shouldAutoSyncForNetwork = useCallback(
    (net: Network.NetworkState) => {
      if (!prefsRef.current.autoSync) return false;
      if (!isNetworkConnected(net)) return false;
      if (prefsRef.current.wifiOnly && net.type !== Network.NetworkStateType.WIFI) {
        return false;
      }
      return true;
    },
    [isNetworkConnected]
  );

  const refreshConnectivity = useCallback(async (): Promise<boolean> => {
    try {
      const net = await Network.getNetworkStateAsync();
      const connected = isNetworkConnected(net);
      setIsOnline(connected);
      return connected;
    } catch {
      return isOnline;
    }
  }, [isNetworkConnected, isOnline]);

  // Hydrate persisted offline state on app launch (survives force-close & restart)
  useEffect(() => {
    (async () => {
      const [cached, queue, history, prefs, cachedUser, detailedStorage] = await Promise.all([
        loadCachedRFIs(),
        loadSyncQueue(),
        loadSyncHistory(),
        loadPreferences(),
        loadCachedUserProfile(),
        getDetailedStorageUsage(),
      ]);
      if (cached && cached.length > 0) setRfis(cached);
      setSyncQueue(queue);
      setSyncHistory(history);
      prefsRef.current = prefs;
      setPreferences(prefs);
      setUserProfile(cachedUser);
      setStorageInfo(detailedStorage);

      const net = await Network.getNetworkStateAsync();
      const connected = isNetworkConnected(net);
      setIsOnline(connected);
      await registerBackgroundSyncTask(prefs.syncIntervalMinutes);
      if (connected) {
        await refreshRFIs();
        await registerPushTokenWithBackend();
        if (queue.length > 0 && shouldAutoSyncForNetwork(net)) {
          await syncAllPending();
        }
      }
      await refreshStorageInfo();
    })();
  }, [refreshRFIs, syncAllPending, shouldAutoSyncForNetwork, refreshStorageInfo, isNetworkConnected]);

  // Auto-sync whenever connectivity returns (respecting Auto Sync & Wi-Fi Only settings)
  useEffect(() => {
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const sub = Network.addNetworkStateListener((state) => {
      const connected = isNetworkConnected(state);
      setIsOnline(connected);
      if (connected) {
        refreshRFIs().catch(() => {});
        if (shouldAutoSyncForNetwork(state)) {
          syncAllPending().catch(() => {});
          // Retry once after cellular/Wi-Fi DNS handshake settles (~2.5s)
          if (retryTimer) clearTimeout(retryTimer);
          retryTimer = setTimeout(() => {
            Network.getNetworkStateAsync()
              .then((fresh) => {
                if (shouldAutoSyncForNetwork(fresh)) {
                  syncAllPending().catch(() => {});
                }
              })
              .catch(() => {});
          }, 2500);
        }
      }
    });
    return () => {
      if (retryTimer) clearTimeout(retryTimer);
      sub.remove();
    };
  }, [syncAllPending, refreshRFIs, shouldAutoSyncForNetwork, isNetworkConnected]);

  // Refresh assigned RFIs and retry pending sync when app returns to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (nextState) => {
      if (nextState === 'active') {
        await refreshStorageInfo();
        const net = await Network.getNetworkStateAsync();
        const connected = isNetworkConnected(net);
        setIsOnline(connected);
        if (connected) {
          refreshRFIs().catch(() => {});
          if (shouldAutoSyncForNetwork(net)) {
            syncAllPending().catch(() => {});
          }
        }
      }
    });
    return () => sub.remove();
  }, [refreshRFIs, syncAllPending, shouldAutoSyncForNetwork, refreshStorageInfo, isNetworkConnected]);

  const saveInspectionOffline = useCallback(
    async (payload: OfflineSyncInspectionPayload) => {
      const updatedQueue = await enqueueOfflineInspection(payload);
      setSyncQueue(updatedQueue);
      setRfis((prev) =>
        prev.map((r) => (r.id === payload.rfiCode ? { ...r, status: payload.decision } : r))
      );
      await refreshStorageInfo();
      try {
        const net = await Network.getNetworkStateAsync();
        if (shouldAutoSyncForNetwork(net)) {
          void syncAllPending();
        }
      } catch {
        // Keep in persistent offline queue
      }
    },
    [syncAllPending, shouldAutoSyncForNetwork, refreshStorageInfo]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        const loginData = await loginEngineer(email, password);
        if (loginData.user) {
          setUserProfile(loginData.user as CachedUserProfile);
        }
        await registerPushTokenWithBackend();
        await refreshRFIs();
        await refreshStorageInfo();
      } catch (err) {
        // Server explicitly rejected credentials or request (e.g. 401 Invalid email or password)
        if (err instanceof ApiHttpError) {
          throw err;
        }

        // Network unreachable: only allow offline resume if same user already signed in earlier on device
        const cachedUser = await loadCachedUserProfile();
        if (cachedUser?.email?.toLowerCase() === email.trim().toLowerCase()) {
          setUserProfile(cachedUser);
          return;
        }
        throw new Error(
          'Unable to reach server. Check network connectivity or ensure your backend is running.'
        );
      }
    },
    [refreshRFIs, refreshStorageInfo]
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
        userProfile,
        preferences,
        isOnline,
        isSyncing,
        storageInfo,
        refreshRFIs,
        refreshStorageInfo,
        refreshConnectivity,
        updatePreferences,
        updateUserPhone,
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
