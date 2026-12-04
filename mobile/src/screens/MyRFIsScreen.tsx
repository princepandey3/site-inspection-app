import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { spacing } from '../theme/theme';
import type { RFIStatus } from '../data/mockData';
import { useInspectionStore } from '../context/InspectionContext';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'MyRFIs'>,
  NativeStackScreenProps<RootStackParamList>
>;

const FILTERS: Array<'All' | RFIStatus> = [
  'All',
  'Overdue',
  'Submitted',
  'Inspected',
  'Approved',
  'Rejected',
];

export default function MyRFIsScreen({ navigation }: Props) {
  const { rfis, isOnline, refreshRFIs } = useInspectionStore();
  const [search, setSearch] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'All' | RFIStatus>('All');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshRFIs();
    } finally {
      setRefreshing(false);
    }
  }, [refreshRFIs]);

  useFocusEffect(
    useCallback(() => {
      refreshRFIs();
    }, [refreshRFIs])
  );

  const filtered = rfis.filter((item) => {
    const matchesFilter = selectedFilter === 'All' || item.status === selectedFilter;
    const matchesSearch =
      item.id.toLowerCase().includes(search.toLowerCase()) ||
      item.section.toLowerCase().includes(search.toLowerCase()) ||
      item.layer.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const getCardStyle = (status: RFIStatus) => {
    switch (status) {
      case 'Overdue':
        return {
          barColor: '#ba1a1a',
          badgeBg: '#ffdad6',
          badgeText: '#93000a',
          icon: 'warning' as const,
          subColor: '#ba1a1a',
        };
      case 'Submitted':
        return {
          barColor: '#fea619',
          badgeBg: '#ffddb8',
          badgeText: '#2a1700',
          icon: 'send' as const,
          subColor: '#855300',
        };
      case 'Inspected':
        return {
          barColor: '#565e74',
          badgeBg: '#dce9ff',
          badgeText: '#45464d',
          icon: 'checklist' as const,
          subColor: '#45464d',
        };
      case 'Rejected':
        return {
          barColor: '#ba1a1a',
          badgeBg: '#ffdad6',
          badgeText: '#93000a',
          icon: 'cancel' as const,
          subColor: '#ba1a1a',
          cardBg: '#fff5f5',
        };
      default:
        return {
          barColor: '#009668',
          badgeBg: '#6ffbbe',
          badgeText: '#002113',
          icon: 'task-alt' as const,
          subColor: '#009668',
        };
    }
  };

  const renderHeader = () => (
    <View>
      {/* Screen Header */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>My Assigned RFIs</Text>
          <Text style={styles.subtitle}>Manage your assigned inspections</Text>
        </View>
        <View style={styles.totalPill}>
          <Text style={styles.totalLabel}>Total</Text>
          <View style={styles.totalCountBadge}>
            <Text style={styles.totalCountText}>{rfis.length}</Text>
          </View>
        </View>
      </View>

      {/* Search & Filter Bar */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={22} color="#76777d" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by RFI ID or package"
            placeholderTextColor="#76777d"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialIcons name="cancel" size={18} color="#76777d" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={styles.tuneBtn} onPress={refreshRFIs}>
          <MaterialIcons name="refresh" size={22} color="#ffffff" />
        </TouchableOpacity>
      </View>

      {/* Offline Notice Banner */}
      <View style={styles.offlineBanner}>
        <View style={styles.offlineIconCircle}>
          <MaterialIcons
            name={isOnline ? 'cloud-done' : 'cloud-off'}
            size={20}
            color={isOnline ? '#009668' : '#684000'}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.offlineTitle}>
            {isOnline ? 'Connected • Synced Cache' : 'You are offline'}
          </Text>
          <Text style={styles.offlineSub}>
            Showing {rfis.length} locally saved RFIs ready for sign-off
          </Text>
        </View>
        <MaterialIcons name="verified" size={18} color="#76777d" />
      </View>

      {/* Horizontal Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FILTERS.map((filter) => {
          const active = selectedFilter === filter;
          const label = filter === 'All' ? `ALL (${rfis.length})` : filter.toUpperCase();
          return (
            <TouchableOpacity
              key={filter}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setSelectedFilter(filter)}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
              {filter === 'Overdue' && <View style={styles.overdueDot} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
        ListHeaderComponent={renderHeader()}
        ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons name="folder-off" size={32} color="#76777d" />
            </View>
            <Text style={styles.emptyTitle}>No RFIs Found</Text>
            <Text style={styles.emptySub}>
              No offline records match your current filter or search criteria.
            </Text>
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={() => {
                setSearch('');
                setSelectedFilter('All');
              }}
            >
              <Text style={styles.resetBtnText}>RESET FILTERS</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item: rfi }) => {
          const st = getCardStyle(rfi.status);
          return (
            <View
              style={[
                styles.card,
                st.cardBg ? { backgroundColor: st.cardBg, borderWidth: 1, borderColor: '#ffdad6' } : undefined,
              ]}
            >
              {/* Top Alert Line */}
              <View style={[styles.topAlertBar, { backgroundColor: st.barColor }]} />

              {/* Card Header */}
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <View style={styles.cardIdRow}>
                    <Text style={styles.rfiId}>{rfi.id}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: st.badgeBg }]}>
                      <MaterialIcons name={st.icon} size={13} color={st.badgeText} />
                      <Text style={[styles.statusText, { color: st.badgeText }]}>
                        {rfi.status}
                      </Text>
                    </View>
                  </View>
                  {rfi.dueLabel && (
                    <Text style={[styles.dueLabel, { color: st.subColor }]}>
                      {rfi.dueLabel}
                    </Text>
                  )}
                </View>

                <View style={styles.offlineReadyPill}>
                  <MaterialIcons name="cloud-done" size={15} color="#009668" />
                  <Text style={styles.offlineReadyText}>Offline Ready</Text>
                </View>
              </View>

              {/* Package & Location Box */}
              <View style={styles.locationBox}>
                <View style={styles.packageRow}>
                  <MaterialIcons name="alt-route" size={18} color="#000000" />
                  <Text style={styles.packageText} numberOfLines={1}>
                    {rfi.section}
                  </Text>
                </View>
                <View style={styles.locationGrid}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.locLabel}>CHAINAGE</Text>
                    <Text style={styles.locValue}>{rfi.chainage}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.locLabel}>LAYER</Text>
                    <Text style={styles.locValue} numberOfLines={1}>
                      {rfi.layer}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Timestamp & CTA */}
              <View style={styles.cardFooter}>
                <View style={styles.timeRow}>
                  <MaterialIcons name="schedule" size={16} color="#45464d" />
                  <Text style={styles.timeText}>{rfi.timeLabel}</Text>
                </View>
                <TouchableOpacity
                  style={styles.viewDetailsBtn}
                  onPress={() => navigation.navigate('RFIDetails', { rfiId: rfi.id })}
                  activeOpacity={0.85}
                >
                  <Text style={styles.viewDetailsText}>VIEW DETAILS</Text>
                  <MaterialIcons name="arrow-forward" size={16} color="#ffffff" />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9ff' },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xl },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 24, fontWeight: '700', color: '#0b1c30', letterSpacing: -0.3 },
  subtitle: { fontSize: 14, fontWeight: '600', color: '#45464d', marginTop: 2 },
  totalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#dce9ff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  totalLabel: { fontSize: 12, fontWeight: '700', color: '#0b1c30' },
  totalCountBadge: {
    backgroundColor: '#000000',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  totalCountText: { fontSize: 12, fontWeight: '700', color: '#ffffff' },
  searchRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  searchBox: {
    flex: 1,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  searchInput: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0b1c30' },
  tuneBtn: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#dce9ff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
  },
  offlineIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(254, 166, 25, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  offlineTitle: { fontSize: 14, fontWeight: '600', color: '#0b1c30' },
  offlineSub: { fontSize: 11, fontWeight: '600', color: '#45464d' },
  filterRow: { gap: 8, paddingBottom: 14 },
  filterChip: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#dce9ff',
  },
  filterChipActive: { backgroundColor: '#000000' },
  filterText: { fontSize: 12, fontWeight: '700', color: '#45464d', letterSpacing: 0.5 },
  filterTextActive: { color: '#ffffff' },
  overdueDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ba1a1a' },
  cardList: { gap: 14 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: spacing.md,
    gap: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  topAlertBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    paddingTop: 4,
  },
  cardIdRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rfiId: { fontSize: 15, fontWeight: '700', color: '#0b1c30' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: { fontSize: 11, fontWeight: '700' },
  dueLabel: { fontSize: 11, fontWeight: '700', marginTop: 4 },
  offlineReadyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#dce9ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  offlineReadyText: { fontSize: 10, fontWeight: '700', color: '#45464d' },
  locationBox: {
    backgroundColor: '#eff4ff',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  packageRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  packageText: { fontSize: 14, fontWeight: '700', color: '#0b1c30', flex: 1 },
  locationGrid: { flexDirection: 'row', gap: 10, paddingTop: 2 },
  locLabel: { fontSize: 10, fontWeight: '700', color: '#76777d', letterSpacing: 0.5 },
  locValue: { fontSize: 13, fontWeight: '600', color: '#0b1c30', marginTop: 2 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  timeText: { fontSize: 11, fontWeight: '700', color: '#45464d' },
  viewDetailsBtn: {
    height: 46,
    paddingHorizontal: 16,
    backgroundColor: '#000000',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  viewDetailsText: { color: '#ffffff', fontSize: 12, fontWeight: '700', letterSpacing: 0.6 },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#dce9ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 19, fontWeight: '700', color: '#0b1c30', marginBottom: 4 },
  emptySub: { fontSize: 13, color: '#45464d', textAlign: 'center', marginBottom: 16 },
  resetBtn: {
    backgroundColor: '#d3e4fe',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  resetBtnText: { fontSize: 12, fontWeight: '700', color: '#0b1c30' },
});
