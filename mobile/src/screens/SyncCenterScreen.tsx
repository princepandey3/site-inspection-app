import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { spacing } from '../theme/theme';
import { useInspectionStore } from '../context/InspectionContext';

export default function SyncCenterScreen() {
  const {
    syncQueue,
    syncHistory,
    isOnline,
    isSyncing,
    preferences,
    syncAllPending,
    refreshConnectivity,
  } = useInspectionStore();
  const [dismissedConflict, setDismissedConflict] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshConnectivity().then((connected) => {
        if (connected && preferences.autoSync && syncQueue.length > 0) {
          void syncAllPending();
        }
      });
    }, [refreshConnectivity, preferences.autoSync, syncQueue.length, syncAllPending])
  );

  const pendingPhotosCount = syncQueue.reduce((sum, item) => sum + item.photos.length, 0);
  const totalPendingItems = syncQueue.length + pendingPhotosCount;
  const latestConflict = syncHistory.find((h) => h.conflictNote);

  const handleSyncNow = async () => {
    const connected = await refreshConnectivity();
    if (!connected) {
      Alert.alert(
        'Device Offline',
        'No active internet connection. Your inspection queue stays safe on phone storage and will auto-sync when connectivity returns.'
      );
      return;
    }

    const { syncedCount, conflictMessage, errorMessage } = await syncAllPending();
    if (syncedCount === 0 && syncQueue.length > 0) {
      Alert.alert(
        'Sync Deferred',
        errorMessage
          ? `Upload paused: ${errorMessage}. Records remain safe in local queue.`
          : 'Could not reach server or session token expired. Records remain safe in local queue.'
      );
      return;
    }
    Alert.alert(
      'Synchronization Complete',
      conflictMessage
        ? `Synced ${syncedCount} inspection(s). Server Rule Applied: ${conflictMessage}`
        : errorMessage
        ? `Synced ${syncedCount} inspection(s). Remaining queued item failed: ${errorMessage}`
        : `Successfully synchronized ${syncedCount} inspection(s) and attached photos.`
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Title & Reassurance Group */}
        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <Text style={styles.pageTitle}>Synchronization Center</Text>
            <View style={styles.onlineBadge}>
              <View
                style={[
                  styles.onlineDot,
                  { backgroundColor: isOnline ? '#009668' : '#ba1a1a' },
                ]}
              />
              <Text style={styles.onlineBadgeText}>{isOnline ? 'ONLINE' : 'OFFLINE'}</Text>
            </View>
          </View>
          <View style={styles.encryptNote}>
            <MaterialIcons name="verified-user" size={18} color="#009668" />
            <Text style={styles.encryptText}>
              All local records and resized site photos are safely stored on device disk until synced.
            </Text>
          </View>
        </View>

        {/* Queue Overview Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={styles.rowGapXs}>
              <MaterialIcons name="cloud-sync" size={22} color="#0b1c30" />
              <Text style={styles.cardHeading}>Queue Overview</Text>
            </View>
            <View style={styles.pendingPill}>
              <Text style={styles.pendingPillText}>
                {totalPendingItems === 0 ? 'ALL SYNCED' : `${totalPendingItems} ITEMS PENDING`}
              </Text>
            </View>
          </View>

          <View style={styles.metricsGrid}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>PENDING SYNC</Text>
              <Text style={styles.metricBig}>{String(totalPendingItems).padStart(2, '0')}</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>INSPECTIONS</Text>
              <Text style={styles.metricBig}>{String(syncQueue.length).padStart(2, '0')}</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>PENDING PHOTOS</Text>
              <Text style={styles.metricBig}>{String(pendingPhotosCount).padStart(2, '0')}</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>LAST SYNC</Text>
              <Text style={styles.metricTime}>{syncHistory[0]?.time ?? 'Ready'}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.syncBtn, isSyncing && { opacity: 0.75 }]}
            onPress={handleSyncNow}
            disabled={isSyncing || syncQueue.length === 0}
            activeOpacity={0.85}
          >
            <MaterialIcons name="sync" size={22} color="#ffffff" />
            <Text style={styles.syncBtnText}>
              {isSyncing
                ? 'SYNCHRONIZING ITEMS...'
                : syncQueue.length === 0
                ? 'ALL ITEMS UP TO DATE'
                : `SYNC NOW (${totalPendingItems} PENDING)`}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Sync Queue */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Text style={styles.cardHeading}>Sync Queue</Text>
            <Text style={styles.sectionMeta}>AUTO-SYNC ON RECONNECT</Text>
          </View>

          {syncQueue.length === 0 ? (
            <View style={styles.queueCard}>
              <View style={[styles.queueIconBox, { backgroundColor: '#e6f7f0' }]}>
                <MaterialIcons name="cloud-done" size={22} color="#009668" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.queueTitle}>Queue Empty</Text>
                <Text style={styles.queueSub}>
                  Every inspection and compressed photo has been persisted and acknowledged.
                </Text>
              </View>
            </View>
          ) : (
            syncQueue.map((item) => (
              <View key={item.clientInspectionId} style={styles.queueCard}>
                <View style={[styles.queueIconBox, { backgroundColor: '#dce9ff' }]}>
                  <MaterialIcons name="assignment" size={22} color="#0b1c30" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.queueTitle} numberOfLines={1}>
                      {item.rfiCode} ({item.decision})
                    </Text>
                    <Text style={styles.queueSize}>{item.photos.length} photos</Text>
                  </View>
                  <View style={styles.statusLine}>
                    <MaterialIcons
                      name={isSyncing ? 'cloud-upload' : 'schedule'}
                      size={15}
                      color={isSyncing ? '#131b2e' : '#855300'}
                    />
                    <Text
                      style={[
                        styles.statusLabel,
                        { color: isSyncing ? '#131b2e' : '#855300' },
                      ]}
                    >
                      {isSyncing ? 'UPLOADING...' : 'WAITING IN PERSISTENT QUEUE'}
                    </Text>
                  </View>
                  <Text style={styles.queueSub} numberOfLines={1}>
                    Captured {new Date(item.deviceCapturedAt).toLocaleString()}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Conflict Notifications */}
        {latestConflict && !dismissedConflict && (
          <View style={styles.sectionBlock}>
            <View style={styles.rowGapXs}>
              <MaterialIcons name="warning" size={20} color="#855300" />
              <Text style={styles.cardHeading}>Conflict Notifications</Text>
            </View>

            <View style={styles.conflictCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.conflictId}>{latestConflict.id}</Text>
                <View style={styles.pendingPill}>
                  <Text style={styles.pendingPillText}>RULE APPLIED</Text>
                </View>
              </View>
              <Text style={styles.conflictBody}>{latestConflict.conflictNote}</Text>
              <TouchableOpacity
                style={styles.resolveBtn}
                onPress={() => setDismissedConflict(true)}
              >
                <MaterialIcons name="call-split" size={18} color="#0b1c30" />
                <Text style={styles.resolveText}>ACKNOWLEDGE CONFLICT LOG</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Sync History */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Text style={styles.cardHeading}>Sync History</Text>
            <TouchableOpacity onPress={() => setHistoryModalOpen(true)}>
              <Text style={[styles.sectionMeta, { color: '#2563eb' }]}>SHOW ALL</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.historyBox}>
            {(syncHistory.length > 0
              ? syncHistory.slice(0, 3)
              : [
                  {
                    id: 'Initial Cache',
                    time: 'Today',
                    desc: 'No sync uploads recorded yet',
                  },
                ]
            ).map((item, idx) => (
              <View key={`${item.id}-${item.time}-${idx}`} style={styles.historyRow}>
                <MaterialIcons
                  name={item.conflictNote ? 'warning' : 'check-circle'}
                  size={18}
                  color={item.conflictNote ? '#855300' : '#009668'}
                  style={{ marginTop: 2 }}
                />
                <View style={{ flex: 1 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.historyId}>{item.id}</Text>
                    <Text style={styles.historyTime}>{item.time}</Text>
                  </View>
                  <Text style={styles.historyDesc}>{item.desc}</Text>
                  {item.conflictNote && (
                    <Text style={[styles.historyDesc, { color: '#855300', marginTop: 2 }]}>
                      {item.conflictNote}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Show All Sync History Modal */}
      <Modal
        visible={historyModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(11, 28, 48, 0.55)',
            justifyContent: 'flex-end',
          }}
        >
          <View
            style={{
              backgroundColor: '#ffffff',
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              maxHeight: '78%',
              padding: 20,
              gap: 12,
            }}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.cardHeading}>
                All Sync History ({syncHistory.length})
              </Text>
              <TouchableOpacity
                onPress={() => setHistoryModalOpen(false)}
                style={{ padding: 4 }}
              >
                <MaterialIcons name="close" size={24} color="#0b1c30" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ gap: 10, paddingBottom: 16 }}>
                {syncHistory.length === 0 ? (
                  <View style={styles.historyRow}>
                    <MaterialIcons name="info-outline" size={18} color="#45464d" />
                    <Text style={styles.historyDesc}>No sync batches recorded yet.</Text>
                  </View>
                ) : (
                  syncHistory.map((item, idx) => (
                    <View
                      key={`modal-${item.id}-${item.time}-${idx}`}
                      style={[
                        styles.historyRow,
                        {
                          backgroundColor: '#f8f9ff',
                          padding: 12,
                          borderRadius: 10,
                        },
                      ]}
                    >
                      <MaterialIcons
                        name={item.conflictNote ? 'warning' : 'check-circle'}
                        size={18}
                        color={item.conflictNote ? '#855300' : '#009668'}
                        style={{ marginTop: 2 }}
                      />
                      <View style={{ flex: 1 }}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.historyId}>{item.id}</Text>
                          <Text style={styles.historyTime}>{item.time}</Text>
                        </View>
                        <Text style={styles.historyDesc}>{item.desc}</Text>
                        {item.conflictNote && (
                          <Text style={[styles.historyDesc, { color: '#855300', marginTop: 3 }]}>
                            Conflict: {item.conflictNote}
                          </Text>
                        )}
                      </View>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9ff' },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#009668' },
  scrollContent: { padding: spacing.md, gap: 16, paddingBottom: spacing.xl },
  titleBlock: { gap: 10 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  pageTitle: { fontSize: 26, fontWeight: '800', color: '#0b1c30', flex: 1 },
  onlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#dce9ff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  onlineBadgeText: { fontSize: 11, fontWeight: '700', color: '#0b1c30' },
  encryptNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eff4ff',
    padding: 12,
    borderRadius: 8,
  },
  encryptText: { fontSize: 13, fontWeight: '600', color: '#45464d', flex: 1 },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: spacing.md,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGapXs: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardHeading: { fontSize: 18, fontWeight: '700', color: '#0b1c30' },
  pendingPill: {
    backgroundColor: '#ffddb8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pendingPillText: { fontSize: 10, fontWeight: '700', color: '#2a1700' },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricBox: {
    width: '48.2%',
    backgroundColor: '#e5eeff',
    padding: 12,
    borderRadius: 8,
  },
  metricLabel: { fontSize: 10, fontWeight: '700', color: '#45464d', letterSpacing: 0.5 },
  metricBig: { fontSize: 26, fontWeight: '800', color: '#0b1c30', marginTop: 4 },
  metricTime: { fontSize: 14, fontWeight: '700', color: '#0b1c30', marginTop: 8 },
  syncBtn: {
    height: 52,
    backgroundColor: '#000000',
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  syncBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '700', letterSpacing: 0.4 },
  sectionBlock: { gap: 10 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  sectionMeta: { fontSize: 11, fontWeight: '700', color: '#45464d' },
  queueCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  queueIconBox: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#e5eeff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  queueTitle: { fontSize: 15, fontWeight: '600', color: '#0b1c30', flex: 1 },
  queueSize: { fontSize: 11, fontWeight: '700', color: '#45464d' },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  statusLabel: { fontSize: 11, fontWeight: '700' },
  queueSub: { fontSize: 13, color: '#45464d', marginTop: 3 },
  progressTrack: {
    height: 10,
    backgroundColor: '#dce9ff',
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 10,
  },
  progressFill: { height: '100%', backgroundColor: '#000000', borderRadius: 999 },
  failedCard: {
    backgroundColor: '#ffdad6',
    borderRadius: 12,
    padding: spacing.md,
    gap: 12,
  },
  failedTop: { flexDirection: 'row', gap: 12 },
  failedIconBox: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#ba1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  failedTitle: { fontSize: 15, fontWeight: '700', color: '#93000a', flex: 1 },
  failedTime: { fontSize: 11, fontWeight: '700', color: '#ba1a1a' },
  failedDesc: { fontSize: 13, fontWeight: '600', color: '#93000a', marginTop: 4 },
  failedActions: { flexDirection: 'row', gap: 10 },
  retryBtn: {
    flex: 1,
    height: 46,
    backgroundColor: '#ba1a1a',
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  retryText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
  discardBtn: {
    flex: 1,
    height: 46,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  discardText: { color: '#0b1c30', fontSize: 11, fontWeight: '700' },
  conflictCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: spacing.md,
    gap: 10,
  },
  conflictId: { fontSize: 15, fontWeight: '700', color: '#0b1c30' },
  conflictBody: { fontSize: 13, color: '#45464d', lineHeight: 19 },
  resolveBtn: {
    height: 48,
    backgroundColor: '#dce9ff',
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  resolveText: { fontSize: 12, fontWeight: '700', color: '#0b1c30' },
  historyBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  historyRow: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#eff4ff',
    padding: 10,
    borderRadius: 8,
  },
  historyId: { fontSize: 12, fontWeight: '700', color: '#0b1c30' },
  historyTime: { fontSize: 11, fontWeight: '600', color: '#45464d' },
  historyDesc: { fontSize: 13, color: '#45464d', marginTop: 2 },
});
