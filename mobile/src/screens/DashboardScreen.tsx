import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { spacing } from '../theme/theme';
import { USER_PROFILE } from '../data/mockData';
import { useInspectionStore } from '../context/InspectionContext';

const MOBILE_READ_NOTIFS_KEY = '@siteinspect/mobile_read_notifs';

const parseChainageRangeMetres = (chainageText: string): [number, number] | null => {
  const matches = [...chainageText.matchAll(/(\d+)\+(\d{1,3})/g)];
  if (matches.length === 0) return null;
  const values = matches.map((m) => Number(m[1]) * 1000 + Number(m[2]));
  return [Math.min(...values), Math.max(...values)];
};

const formatChainageKm = (metres: number): string => {
  const km = Math.floor(metres / 1000);
  const rem = Math.round(metres % 1000);
  return `KM ${String(km).padStart(2, '0')}+${String(rem).padStart(3, '0')}`;
};

const haversineMetres = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const formatGpsDistance = (metres: number): string =>
  metres >= 1000 ? `${(metres / 1000).toFixed(2)} km away` : `${Math.round(metres)} m away`;

const getCorridorStatusColor = (status: string): string => {
  if (status === 'Overdue' || status === 'Rejected') return '#ba1a1a';
  if (status === 'Submitted' || status === 'Pending') return '#d97706';
  if (status === 'Inspected') return '#1d4ed8';
  return '#047857';
};

interface DashboardNotification {
  id: string;
  title: string;
  body: string;
  severity: 'error' | 'warning' | 'info';
  rfiId?: string;
  goToSync?: boolean;
}

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

export default function DashboardScreen({ navigation }: Props) {
  const {
    rfis,
    syncQueue,
    syncHistory,
    userProfile,
    storageInfo,
    refreshRFIs,
    refreshConnectivity,
    syncAllPending,
    isSyncing,
  } = useInspectionStore();
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'synced' | 'complete'>('idle');
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [corridorMapOpen, setCorridorMapOpen] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [selectedCorridorRfiId, setSelectedCorridorRfiId] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(MOBILE_READ_NOTIFS_KEY)
      .then((raw) => {
        if (raw) setReadNotifIds(JSON.parse(raw) as string[]);
      })
      .catch(() => {});
  }, []);

  const allNotifications = useMemo<DashboardNotification[]>(() => {
    const items: DashboardNotification[] = [];
    for (const rfi of rfis) {
      if (rfi.status === 'Overdue') {
        items.push({
          id: `overdue-${rfi.id}`,
          title: `${rfi.id} Overdue`,
          body: `${rfi.section} • ${rfi.layer} exceeded 2 working-day limit.`,
          severity: 'error',
          rfiId: rfi.id,
        });
      }
    }
    for (const hist of syncHistory) {
      if (hist.conflictNote) {
        items.push({
          id: `conflict-${hist.id}-${hist.time}`,
          title: `Sync Conflict Resolved (${hist.id})`,
          body: hist.conflictNote,
          severity: 'warning',
          goToSync: true,
        });
      }
    }
    if (syncQueue.length > 0) {
      items.push({
        id: `queue-${syncQueue.map((q) => q.clientInspectionId).join(',')}`,
        title: `${syncQueue.length} Pending Upload${syncQueue.length > 1 ? 's' : ''}`,
        body: 'Saved safely offline and ready to sync.',
        severity: 'info',
        goToSync: true,
      });
    }
    if (storageInfo.lowStorageWarning) {
      items.push({
        id: 'low-storage-warning',
        title: 'Low Device Storage (<250 MB)',
        body: `Only ${storageInfo.availableGb.toFixed(1)} GB free. Sync pending inspections to free disk space.`,
        severity: 'warning',
        goToSync: true,
      });
    }
    return items;
  }, [rfis, syncHistory, syncQueue, storageInfo.lowStorageWarning, storageInfo.availableGb]);

  const unreadNotifications = allNotifications.filter((n) => !readNotifIds.includes(n.id));

  const markNotificationsRead = async (ids: string[]) => {
    const next = Array.from(new Set([...readNotifIds, ...ids]));
    setReadNotifIds(next);
    await AsyncStorage.setItem(MOBILE_READ_NOTIFS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const firstName = (userProfile?.name || USER_PROFILE.name).split(' ')[0] || 'Rahul';
  const avatarInitials = (userProfile?.name || USER_PROFILE.name)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  useFocusEffect(
    useCallback(() => {
      refreshConnectivity();
      refreshRFIs();
    }, [refreshConnectivity, refreshRFIs])
  );

  const recentRfis = rfis.slice(0, 3);
  const totalCount = rfis.length;
  const pendingCount = rfis.filter((r) => r.status === 'Pending' || r.status === 'Submitted').length;
  const overdueCount = rfis.filter((r) => r.status === 'Overdue').length;
  const completedCount = rfis.filter((r) => r.status === 'Approved' || r.status === 'Rejected').length;

  const handleQuickSync = async () => {
    if (syncState === 'syncing' || isSyncing) return;
    const connected = await refreshConnectivity();
    if (!connected) {
      Alert.alert(
        'Device Offline',
        'Turn on mobile data or Wi-Fi to sync. Pending updates stay saved safely offline.'
      );
      return;
    }
    setSyncState('syncing');
    const res = await syncAllPending();
    if (res.syncedCount > 0 && !res.errorMessage) {
      setSyncState('synced');
      setTimeout(() => {
        setSyncState('idle');
      }, 2000);
    } else {
      setSyncState('idle');
      if (res.errorMessage) {
        Alert.alert('Sync Deferred', `${res.errorMessage}. Records remain saved locally.`);
      }
    }
  };

  const corridorSummary = useMemo(() => {
    const projectNames = Array.from(
      new Set(rfis.map((r) => r.projectName?.trim()).filter((p): p is string => Boolean(p)))
    );
    const projectSubtitle =
      projectNames.length > 0 ? projectNames.join(' • ') : USER_PROFILE.project;

    const parsedEntries = rfis.map((rfi) => {
      const range = parseChainageRangeMetres(rfi.chainage || '');
      return {
        rfi,
        startM: range ? range[0] : null,
        endM: range ? range[1] : null,
        midM: range ? (range[0] + range[1]) / 2 : null,
      };
    });

    const validStarts = parsedEntries
      .map((e) => e.startM)
      .filter((v): v is number => v !== null);
    const validEnds = parsedEntries
      .map((e) => e.endM)
      .filter((v): v is number => v !== null);

    let minM: number | null = validStarts.length > 0 ? Math.min(...validStarts) : null;
    let maxM: number | null = validEnds.length > 0 ? Math.max(...validEnds) : null;

    let rangeLabel = USER_PROFILE.corridor;
    if (minM !== null && maxM !== null) {
      rangeLabel =
        minM === maxM
          ? formatChainageKm(minM)
          : `${formatChainageKm(minM)} to ${formatChainageKm(maxM)}`;
    } else if (rfis.length > 0) {
      rangeLabel = rfis[0].chainage;
    }

    const sorted = [...parsedEntries].sort((a, b) => {
      if (a.midM !== null && b.midM !== null) return a.midM - b.midM;
      if (a.midM !== null) return -1;
      if (b.midM !== null) return 1;
      return a.rfi.id.localeCompare(b.rfi.id);
    });

    const span = minM !== null && maxM !== null ? maxM - minM : 0;
    const nodes = sorted.map((entry, idx) => {
      let percent = 50;
      if (entry.midM !== null && minM !== null && maxM !== null) {
        percent =
          span === 0
            ? 50
            : Math.min(93, Math.max(7, ((entry.midM - minM) / span) * 86 + 7));
      } else if (sorted.length > 1) {
        percent = Math.min(93, Math.max(7, (idx / (sorted.length - 1)) * 86 + 7));
      }
      return {
        rfi: entry.rfi,
        percent,
      };
    });

    return {
      projectSubtitle,
      rangeLabel,
      startLabel: minM !== null ? formatChainageKm(minM) : 'Start',
      endLabel: maxM !== null ? formatChainageKm(maxM) : 'End',
      nodes,
    };
  }, [rfis]);

  const handleLocateMe = async () => {
    if (locatingGps) return;
    setLocatingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Location Permission',
          'Allow location permission to compute offline GPS distance to your assigned RFIs.'
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      Alert.alert(
        'GPS Unavailable',
        'Could not obtain a GPS fix right now. Corridor chainages still work 100% offline.'
      );
    } finally {
      setLocatingGps(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header Greeting Area */}
        <View style={styles.topHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>Hi, {firstName}</Text>
            <Text style={styles.projectSub} numberOfLines={1}>
              {corridorSummary.projectSubtitle}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.notifBtn}
              onPress={() => setNotifModalOpen(true)}
            >
              <MaterialIcons name="notifications" size={22} color="#0b1c30" />
              {unreadNotifications.length > 0 && <View style={styles.notifDot} />}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.avatar}
              onPress={() => navigation.navigate('MainTabs', { screen: 'Profile' })}
            >
              <Text style={styles.avatarText}>{avatarInitials}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {storageInfo.lowStorageWarning && (
          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'Sync' })}
            activeOpacity={0.85}
            style={{
              backgroundColor: '#ffdad6',
              borderRadius: 12,
              padding: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              borderWidth: 1,
              borderColor: '#f5b8b1',
            }}
          >
            <MaterialIcons name="sd-storage" size={20} color="#93000a" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#93000a' }}>
                Low Device Storage ({storageInfo.availableGb.toFixed(1)} GB free)
              </Text>
              <Text style={{ fontSize: 11, color: '#690005', marginTop: 1 }}>
                Less than 250 MB left. Sync queued inspections to free local photo space.
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color="#93000a" />
          </TouchableOpacity>
        )}

        {/* Prominent Synchronization Card */}
        <TouchableOpacity
          style={styles.syncCard}
          activeOpacity={0.95}
          onPress={() => navigation.navigate('MainTabs', { screen: 'Sync' })}
        >
          <View style={styles.syncTop}>
            <View style={styles.syncIconBox}>
              <MaterialIcons name="cloud-sync" size={22} color="#fea619" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.syncTitle}>Cloud Sync</Text>
              <Text style={styles.syncSub}>
                {syncState === 'complete' || syncState === 'synced'
                  ? 'Last synced just now'
                  : syncHistory[0]?.time
                  ? `Last synced at ${syncHistory[0].time}`
                  : 'Ready to sync'}
              </Text>
            </View>
          </View>

          <View style={styles.syncBottom}>
            <View style={styles.syncPendingRow}>
              <View style={styles.syncCountBadge}>
                <Text style={styles.syncCountText}>{syncQueue.length}</Text>
              </View>
              <Text style={styles.syncPendingLabel}>pending updates to upload</Text>
            </View>

            <TouchableOpacity
              style={styles.syncNowBtn}
              onPress={handleQuickSync}
              disabled={syncState === 'syncing'}
              activeOpacity={0.85}
            >
              <MaterialIcons
                name={syncState === 'synced' ? 'check' : 'sync'}
                size={18}
                color="#2a1700"
              />
              <Text style={styles.syncNowText}>
                {syncState === 'syncing'
                  ? 'Syncing...'
                  : syncState === 'synced' || syncState === 'complete'
                  ? 'Synced'
                  : 'Sync Now'}
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>

        {/* Quick Action Launchpad */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.actionPill}
            onPress={() => navigation.navigate('InspectionForm', { rfiId: 'RFI-1042' })}
          >
            <MaterialIcons name="add-circle" size={20} color="#855300" />
            <Text style={styles.actionLabel}>New RFI</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionPill}
            onPress={() => setCorridorMapOpen(true)}
          >
            <MaterialIcons name="map" size={20} color="#45464d" />
            <Text style={styles.actionLabel}>Corridor</Text>
          </TouchableOpacity>
        </View>

        {/* Overview (2x2 Grid) */}
        <View>
          <Text style={styles.sectionTitle}>Overview</Text>
          <View style={styles.overviewGrid}>
            <View style={styles.overviewRow}>
              <View style={styles.statCard}>
                <View style={styles.statHeader}>
                  <Text style={styles.statLabel}>Total RFIs</Text>
                  <View style={[styles.statIconBox, { backgroundColor: '#e5eeff' }]}>
                    <MaterialIcons name="assignment" size={18} color="#131b2e" />
                  </View>
                </View>
                <Text style={styles.statValue}>{String(totalCount).padStart(2, '0')}</Text>
              </View>

              <View style={styles.statCard}>
                <View style={styles.statHeader}>
                  <Text style={styles.statLabel}>Pending</Text>
                  <View style={[styles.statIconBox, { backgroundColor: '#ffddb8' }]}>
                    <MaterialIcons name="schedule" size={18} color="#653e00" />
                  </View>
                </View>
                <Text style={[styles.statValue, { color: '#855300' }]}>
                  {String(pendingCount).padStart(2, '0')}
                </Text>
              </View>
            </View>

            <View style={styles.overviewRow}>
              <View style={styles.statCard}>
                <View style={styles.statHeader}>
                  <Text style={styles.statLabel}>Overdue</Text>
                  <View style={[styles.statIconBox, { backgroundColor: '#ffdad6' }]}>
                    <MaterialIcons name="error-outline" size={18} color="#ba1a1a" />
                  </View>
                </View>
                <Text style={[styles.statValue, { color: '#ba1a1a' }]}>
                  {String(overdueCount).padStart(2, '0')}
                </Text>
              </View>

              <View style={styles.statCard}>
                <View style={styles.statHeader}>
                  <Text style={styles.statLabel}>Completed</Text>
                  <View style={[styles.statIconBox, { backgroundColor: '#6ffbbe' }]}>
                    <MaterialIcons name="check" size={18} color="#009668" />
                  </View>
                </View>
                <Text style={styles.statValue}>{String(completedCount).padStart(2, '0')}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Active Corridor Strip */}
        <View style={styles.corridorCard}>
          <View style={styles.corridorLeft}>
            <View style={styles.corridorIconBox}>
              <MaterialIcons name="route" size={20} color="#131b2e" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.corridorLabel}>
                Active Corridor ({rfis.length} RFI{rfis.length === 1 ? '' : 's'})
              </Text>
              <Text style={styles.corridorValue} numberOfLines={1}>
                {corridorSummary.rangeLabel}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.viewMapBtn}
            onPress={() => setCorridorMapOpen(true)}
          >
            <Text style={styles.viewMapText}>View Map</Text>
            <MaterialIcons name="chevron-right" size={16} color="#0b1c30" />
          </TouchableOpacity>
        </View>

        {/* Recent RFIs */}
        <View style={styles.recentSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Text style={styles.sectionTitle}>Recent RFIs</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{recentRfis.length}</Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.viewAllBtn}
              onPress={() => navigation.navigate('MainTabs', { screen: 'MyRFIs' })}
            >
              <Text style={styles.viewAllText}>View all</Text>
              <MaterialIcons name="arrow-forward" size={16} color="#855300" />
            </TouchableOpacity>
          </View>

          <View style={styles.rfiList}>
            {recentRfis.map((rfi) => {
              const isOverdue = rfi.status === 'Overdue' || rfi.status === 'Rejected';
              const isPending = rfi.status === 'Pending' || rfi.status === 'Submitted';
              const isInspected = rfi.status === 'Inspected';
              const pillBg = isOverdue
                ? '#ffdad6'
                : isPending
                ? '#ffddb8'
                : isInspected
                ? '#dce9ff'
                : '#6ffbbe';
              const pillText = isOverdue
                ? '#93000a'
                : isPending
                ? '#2a1700'
                : isInspected
                ? '#45464d'
                : '#002113';

              return (
                <TouchableOpacity
                  key={rfi.id}
                  style={styles.rfiCard}
                  onPress={() => navigation.navigate('RFIDetails', { rfiId: rfi.id })}
                  activeOpacity={0.85}
                >
                  <View style={styles.rfiTop}>
                    <View style={styles.rfiIdRow}>
                      <View style={styles.rfiIdChip}>
                        <Text style={styles.rfiIdText}>{rfi.id}</Text>
                      </View>
                      <View style={[styles.statusPill, { backgroundColor: pillBg }]}>
                        <Text style={[styles.statusText, { color: pillText }]}>
                          {rfi.status}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.rfiTime, isOverdue && { color: '#ba1a1a' }]}>
                      {rfi.timeLabel}
                    </Text>
                  </View>

                  <View>
                    <Text style={styles.rfiTitle}>{rfi.title}</Text>
                    <Text style={styles.rfiMeta}>{rfi.section}</Text>
                  </View>

                  <View style={styles.rfiFooter}>
                    <Text style={styles.rfiChainage}>{rfi.chainage}</Text>
                    <TouchableOpacity
                      style={[
                        styles.rfiActionBtn,
                        isPending
                          ? { backgroundColor: '#131b2e' }
                          : isOverdue
                          ? { backgroundColor: '#ba1a1a' }
                          : { backgroundColor: '#e5eeff' },
                      ]}
                      onPress={() =>
                        isPending
                          ? navigation.navigate('InspectionForm', { rfiId: rfi.id })
                          : navigation.navigate('RFIDetails', { rfiId: rfi.id })
                      }
                    >
                      {isOverdue && <MaterialIcons name="priority-high" size={16} color="#ffffff" />}
                      <Text
                        style={[
                          styles.rfiActionText,
                          { color: isPending || isOverdue ? '#ffffff' : '#0b1c30' },
                        ]}
                      >
                        {isPending ? 'Inspect' : isOverdue ? 'Review' : 'Details'}
                      </Text>
                      {!isOverdue && (
                        <MaterialIcons
                          name="arrow-forward"
                          size={16}
                          color={isPending ? '#ffffff' : '#0b1c30'}
                        />
                      )}
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Real Notifications Modal */}
      <Modal
        visible={notifModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNotifModalOpen(false)}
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
              maxHeight: '72%',
              padding: 20,
              gap: 12,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottomWidth: 1,
                borderBottomColor: '#e5eeff',
                paddingBottom: 10,
              }}
            >
              <Text style={{ fontSize: 18, fontWeight: '700', color: '#0b1c30' }}>
                Notifications ({unreadNotifications.length})
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                {unreadNotifications.length > 0 && (
                  <TouchableOpacity
                    onPress={() => markNotificationsRead(unreadNotifications.map((n) => n.id))}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#2563eb' }}>
                      Mark all read
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setNotifModalOpen(false)}>
                  <MaterialIcons name="close" size={22} color="#0b1c30" />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {unreadNotifications.length === 0 ? (
                <View style={{ paddingVertical: 28, alignItems: 'center', gap: 8 }}>
                  <MaterialIcons name="notifications-none" size={32} color="#76777d" />
                  <Text style={{ fontSize: 14, color: '#45464d', fontWeight: '600' }}>
                    No unread notifications
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10, paddingBottom: 16 }}>
                  {unreadNotifications.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={{
                        flexDirection: 'row',
                        gap: 10,
                        padding: 12,
                        borderRadius: 10,
                        backgroundColor:
                          item.severity === 'error'
                            ? '#ffdad6'
                            : item.severity === 'warning'
                            ? '#ffddb8'
                            : '#eff4ff',
                      }}
                      onPress={async () => {
                        await markNotificationsRead([item.id]);
                        setNotifModalOpen(false);
                        if (item.rfiId) {
                          navigation.navigate('RFIDetails', { rfiId: item.rfiId });
                        } else if (item.goToSync) {
                          navigation.navigate('MainTabs', { screen: 'Sync' });
                        }
                      }}
                    >
                      <MaterialIcons
                        name={
                          item.severity === 'error'
                            ? 'warning'
                            : item.severity === 'warning'
                            ? 'call-split'
                            : 'cloud-upload'
                        }
                        size={20}
                        color={
                          item.severity === 'error'
                            ? '#ba1a1a'
                            : item.severity === 'warning'
                            ? '#855300'
                            : '#0b1c30'
                        }
                        style={{ marginTop: 2 }}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#0b1c30' }}>
                          {item.title}
                        </Text>
                        <Text style={{ fontSize: 12, color: '#45464d', marginTop: 2 }}>
                          {item.body}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Offline Active Corridor Map Modal */}
      <Modal
        visible={corridorMapOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCorridorMapOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(11,28,48,0.55)',
            justifyContent: 'flex-end',
          }}
        >
          <View
            style={{
              backgroundColor: '#ffffff',
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              padding: spacing.lg,
              maxHeight: '88%',
              gap: 12,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 18, fontWeight: '800', color: '#0b1c30' }}>
                    Corridor Schematic
                  </Text>
                  <View
                    style={{
                      backgroundColor: '#d1fae5',
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 999,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#065f46' }}>
                      OFFLINE READY
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#45464d', marginTop: 2 }}>
                  {corridorSummary.rangeLabel}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setCorridorMapOpen(false)}
                style={{ padding: 4 }}
              >
                <MaterialIcons name="close" size={22} color="#0b1c30" />
              </TouchableOpacity>
            </View>

            {/* Offline Schematic Road Plot */}
            <View
              style={{
                backgroundColor: '#eff4ff',
                borderRadius: 12,
                padding: 12,
                gap: 10,
                borderWidth: 1,
                borderColor: '#dbe5f7',
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#0b1c30' }}>
                  {corridorSummary.startLabel}
                </Text>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#0b1c30' }}>
                  {corridorSummary.endLabel}
                </Text>
              </View>

              <View style={{ height: 48, justifyContent: 'center', position: 'relative' }}>
                <View
                  style={{
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: '#1e293b',
                    justifyContent: 'center',
                    paddingHorizontal: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    {Array.from({ length: 12 }).map((_, idx) => (
                      <View
                        key={idx}
                        style={{
                          width: 10,
                          height: 2,
                          borderRadius: 1,
                          backgroundColor: '#cbd5e1',
                        }}
                      />
                    ))}
                  </View>
                </View>

                {corridorSummary.nodes.map(({ rfi, percent }) => {
                  const color = getCorridorStatusColor(rfi.status);
                  const isSelected = selectedCorridorRfiId === rfi.id;
                  return (
                    <TouchableOpacity
                      key={rfi.id}
                      onPress={() => setSelectedCorridorRfiId(rfi.id)}
                      style={{
                        position: 'absolute',
                        left: `${percent}%`,
                        marginLeft: -12,
                        top: 12,
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        backgroundColor: color,
                        borderWidth: isSelected ? 3 : 2,
                        borderColor: isSelected ? '#0b1c30' : '#ffffff',
                        justifyContent: 'center',
                        alignItems: 'center',
                        elevation: 3,
                      }}
                    >
                      <View
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: '#ffffff',
                        }}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Legend + GPS Locate Button */}
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {[
                    { label: 'Overdue', color: '#ba1a1a' },
                    { label: 'Pending', color: '#d97706' },
                    { label: 'Inspected', color: '#1d4ed8' },
                    { label: 'Approved', color: '#047857' },
                  ].map((item) => (
                    <View
                      key={item.label}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                    >
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: item.color,
                        }}
                      />
                      <Text style={{ fontSize: 10, fontWeight: '600', color: '#45464d' }}>
                        {item.label}
                      </Text>
                    </View>
                  ))}
                </View>

                <TouchableOpacity
                  onPress={handleLocateMe}
                  disabled={locatingGps}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    backgroundColor: '#0b1c30',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 8,
                  }}
                >
                  {locatingGps ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <MaterialIcons name="my-location" size={14} color="#ffffff" />
                  )}
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#ffffff' }}>
                    {userCoords ? 'Refresh GPS' : 'Locate Me (Offline GPS)'}
                  </Text>
                </TouchableOpacity>
              </View>

              {userCoords && (
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#0b1c30' }}>
                  Current GPS: {userCoords.lat.toFixed(5)}, {userCoords.lng.toFixed(5)}
                </Text>
              )}
            </View>

            {/* Ordered Corridor RFI List */}
            <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
              {corridorSummary.nodes.length === 0 ? (
                <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, color: '#45464d' }}>
                    No assigned RFIs in this corridor yet.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 8, paddingBottom: 8 }}>
                  {corridorSummary.nodes.map(({ rfi }) => {
                    const statusColor = getCorridorStatusColor(rfi.status);
                    const isSelected = selectedCorridorRfiId === rfi.id;
                    const canInspect =
                      rfi.status === 'Pending' ||
                      rfi.status === 'Submitted' ||
                      rfi.status === 'Overdue';
                    const distanceMetres =
                      userCoords && rfi.targetLat != null && rfi.targetLng != null
                        ? haversineMetres(
                            userCoords.lat,
                            userCoords.lng,
                            rfi.targetLat,
                            rfi.targetLng
                          )
                        : null;

                    return (
                      <TouchableOpacity
                        key={rfi.id}
                        activeOpacity={0.85}
                        onPress={() => setSelectedCorridorRfiId(rfi.id)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: 12,
                          borderRadius: 10,
                          backgroundColor: isSelected ? '#e5eeff' : '#f8fafc',
                          borderWidth: isSelected ? 1.5 : 1,
                          borderColor: isSelected ? '#0b1c30' : '#e2e8f0',
                        }}
                      >
                        <View style={{ flex: 1, gap: 3 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <View
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: 4,
                                backgroundColor: statusColor,
                              }}
                            />
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#0b1c30' }}>
                              {rfi.id}
                            </Text>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: statusColor }}>
                              • {rfi.status}
                            </Text>
                          </View>
                          <Text
                            style={{ fontSize: 14, fontWeight: '700', color: '#0b1c30' }}
                            numberOfLines={1}
                          >
                            {rfi.title || rfi.section}
                          </Text>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#45464d' }}>
                            {rfi.chainage}
                            {rfi.targetLat != null && rfi.targetLng != null
                              ? ` • GPS ${rfi.targetLat.toFixed(4)}, ${rfi.targetLng.toFixed(4)}`
                              : ''}
                          </Text>
                          {distanceMetres !== null && (
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#047857' }}>
                              {formatGpsDistance(distanceMetres)}
                            </Text>
                          )}
                        </View>

                        <TouchableOpacity
                          onPress={() => {
                            setCorridorMapOpen(false);
                            if (canInspect) {
                              navigation.navigate('InspectionForm', { rfiId: rfi.id });
                            } else {
                              navigation.navigate('RFIDetails', { rfiId: rfi.id });
                            }
                          }}
                          style={{
                            backgroundColor: canInspect ? '#131b2e' : '#e5eeff',
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            borderRadius: 8,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '700',
                              color: canInspect ? '#ffffff' : '#0b1c30',
                            }}
                          >
                            {canInspect ? 'Inspect' : 'Details'}
                          </Text>
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9ff' },
  scrollContent: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  greeting: { fontSize: 28, fontWeight: '800', color: '#0b1c30', letterSpacing: -0.5 },
  projectSub: { fontSize: 15, fontWeight: '500', color: '#45464d', marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notifBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e5eeff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ba1a1a',
    borderWidth: 1.5,
    borderColor: '#f8f9ff',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#131b2e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  syncCard: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 18,
    borderWidth: 1,
    borderColor: '#1e293b',
    gap: 14,
    overflow: 'hidden',
  },
  syncTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  syncIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  syncTitle: { color: '#ffffff', fontSize: 18, fontWeight: '700' },
  syncSub: { color: '#cbd5e1', fontSize: 13, fontWeight: '500', marginTop: 2 },
  syncBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  syncPendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  syncCountBadge: {
    minWidth: 30,
    height: 30,
    paddingHorizontal: 6,
    borderRadius: 6,
    backgroundColor: '#fea619',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  syncCountText: { color: '#2a1700', fontSize: 14, fontWeight: '800' },
  syncPendingLabel: {
    flex: 1,
    flexShrink: 1,
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 17,
  },
  syncNowBtn: {
    height: 40,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fea619',
    paddingHorizontal: 13,
    borderRadius: 8,
  },
  syncNowText: { color: '#2a1700', fontSize: 13, fontWeight: '700' },
  quickActions: { flexDirection: 'row', gap: 8 },
  actionPill: {
    flex: 1,
    height: 48,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  actionLabel: { fontSize: 13, fontWeight: '600', color: '#0b1c30' },
  sectionTitle: { fontSize: 19, fontWeight: '700', color: '#0b1c30', marginBottom: 8 },
  overviewGrid: { gap: 8 },
  overviewRow: { flexDirection: 'row', gap: 8 },
  statCard: {
    flex: 1,
    minHeight: 100,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  statHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statLabel: { fontSize: 13, fontWeight: '600', color: '#45464d' },
  statIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statValue: { fontSize: 32, fontWeight: '800', color: '#0b1c30', marginTop: 6 },
  corridorCard: {
    backgroundColor: '#eff4ff',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  corridorLeft: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  corridorIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#dce9ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  corridorLabel: { fontSize: 14, fontWeight: '600', color: '#0b1c30' },
  corridorValue: { fontSize: 12, fontWeight: '600', color: '#45464d', marginTop: 1 },
  viewMapBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#e5eeff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewMapText: { fontSize: 12, fontWeight: '700', color: '#0b1c30' },
  recentSection: { gap: 8 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#dce9ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  countBadgeText: { fontSize: 11, fontWeight: '700', color: '#0b1c30' },
  viewAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllText: { fontSize: 14, fontWeight: '700', color: '#855300' },
  rfiList: { gap: 10 },
  rfiCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: spacing.md,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  rfiTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rfiIdRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rfiIdChip: {
    backgroundColor: '#e5eeff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  rfiIdText: { fontSize: 12, fontWeight: '700', color: '#0b1c30' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusText: { fontSize: 11, fontWeight: '700' },
  rfiTime: { fontSize: 12, fontWeight: '600', color: '#45464d' },
  rfiTitle: { fontSize: 17, fontWeight: '700', color: '#0b1c30' },
  rfiMeta: { fontSize: 13, fontWeight: '600', color: '#45464d', marginTop: 2 },
  rfiFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  rfiChainage: { fontSize: 13, fontWeight: '600', color: '#45464d', flex: 1 },
  rfiActionBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rfiActionText: { fontSize: 13, fontWeight: '600' },
});
