import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import * as Network from 'expo-network';
import {
  appendSyncHistory,
  cleanupSyncedPhotos,
  clearInspectionDraft,
  loadPreferences,
  loadSyncQueue,
  saveSyncQueue,
  type OfflineSyncInspectionPayload,
  type SyncHistoryEntry,
} from './offlineStore';
import { loadMobileAuthToken, syncSingleInspection } from './api';

export const BACKGROUND_SYNC_TASK = 'SITEINSPECT_BACKGROUND_SYNC_TASK';

/**
 * Headless background task (backed by WorkManager on Android & BGAppRefresh on iOS).
 * Defined at module top-level so OS wakeups after force-close or phone reboot
 * can drain the persisted queue cleanly without user interaction.
 */
TaskManager.defineTask(BACKGROUND_SYNC_TASK, async () => {
  try {
    const queue = await loadSyncQueue();
    if (queue.length === 0) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    const prefs = await loadPreferences();
    if (!prefs.autoSync) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    const token = await loadMobileAuthToken();
    const net = await Network.getNetworkStateAsync();
    const connected = Boolean(net.isConnected && net.type !== Network.NetworkStateType.NONE);
    if (!token || !connected) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }
    if (prefs.wifiOnly && net.type !== Network.NetworkStateType.WIFI) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    const remaining: OfflineSyncInspectionPayload[] = [];
    let syncedCount = 0;
    const conflictMessages: string[] = [];

    for (const item of queue) {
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
      } catch {
        remaining.push(item);
      }
    }

    const conflictMessage =
      conflictMessages.length > 0 ? conflictMessages.join('\n') : undefined;

    await saveSyncQueue(remaining);

    if (syncedCount > 0) {
      const entry: SyncHistoryEntry = {
        id: `BG-Batch #${Math.floor(2000 + Math.random() * 900)}`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        desc: `${syncedCount} queued inspection(s) synced in background`,
        conflictNote: conflictMessage,
      };
      await appendSyncHistory(entry);
      return BackgroundFetch.BackgroundFetchResult.NewData;
    }

    return BackgroundFetch.BackgroundFetchResult.Failed;
  } catch {
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export async function registerBackgroundSyncTask(intervalMinutes = 15): Promise<void> {
  try {
    const status = await BackgroundFetch.getStatusAsync();
    if (
      status === BackgroundFetch.BackgroundFetchStatus.Restricted ||
      status === BackgroundFetch.BackgroundFetchStatus.Denied
    ) {
      return;
    }

    await BackgroundFetch.registerTaskAsync(BACKGROUND_SYNC_TASK, {
      minimumInterval: Math.max(15, intervalMinutes) * 60,
      stopOnTerminate: false, // Continue via Android WorkManager after force-close
      startOnBoot: true, // Resume after phone restart
    });
  } catch {
    // Graceful no-op in Expo Go / unsupported web targets
  }
}
