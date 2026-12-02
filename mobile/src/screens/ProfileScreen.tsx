import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { spacing } from '../theme/theme';
import { USER_PROFILE } from '../data/mockData';
import { useInspectionStore } from '../context/InspectionContext';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Profile'>,
  NativeStackScreenProps<RootStackParamList>
>;

export default function ProfileScreen({ navigation }: Props) {
  const { storageInfo, syncQueue, syncHistory, signOut } = useInspectionStore();
  const [autoSync, setAutoSync] = useState(true);
  const [wifiOnly, setWifiOnly] = useState(true);
  const [biometrics, setBiometrics] = useState(true);
  const [conflictNotifs, setConflictNotifs] = useState(true);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileTop}>
            <View style={styles.profileLeft}>
              <View style={styles.avatarWrap}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{USER_PROFILE.initials}</Text>
                </View>
                <View style={styles.onlineBadgeDot} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{USER_PROFILE.name}</Text>
                <View style={styles.roleMetaRow}>
                  <View style={styles.engBadge}>
                    <Text style={styles.engBadgeText}>ENG-1024</Text>
                  </View>
                  <Text style={styles.roleText} numberOfLines={1}>
                    Site QA / Site Engineer
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => Alert.alert('Edit Profile', 'Profile editing is managed by admin.')}
            >
              <MaterialIcons name="edit" size={16} color="#0b1c30" />
              <Text style={styles.editBtnText}>EDIT</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.emailBar}>
            <MaterialIcons name="mail" size={18} color="#45464d" />
            <Text style={styles.emailText} numberOfLines={1}>
              rahul.sharma@nhai-infra.gov.in
            </Text>
          </View>
        </View>

        {/* Storage Management Section */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <View style={styles.rowGapXs}>
              <MaterialIcons name="storage" size={20} color="#000000" />
              <Text style={styles.sectionTitle}>Storage Management</Text>
            </View>
            <View style={styles.healthyRow}>
              <MaterialIcons
                name={storageInfo.lowStorageWarning ? 'warning' : 'verified'}
                size={15}
                color={storageInfo.lowStorageWarning ? '#ba1a1a' : '#009668'}
              />
              <Text
                style={[
                  styles.healthyText,
                  storageInfo.lowStorageWarning ? { color: '#ba1a1a' } : undefined,
                ]}
              >
                {storageInfo.lowStorageWarning ? 'Low Storage Warning' : 'Local Healthy'}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.capLabel}>Device Capacity</Text>
              <Text style={styles.capValue}>
                {storageInfo.availableGb.toFixed(1)} GB free / {storageInfo.totalGb.toFixed(1)} GB
              </Text>
            </View>

            {/* Segmented Bar */}
            <View style={styles.barTrack}>
              <View style={{ width: '18%', backgroundColor: '#000000', height: '100%' }} />
              <View style={{ width: '14%', backgroundColor: '#fea619', height: '100%' }} />
              <View style={{ width: '35%', backgroundColor: '#cbdbf5', height: '100%' }} />
            </View>

            <View style={styles.storageGrid}>
              <View style={styles.storageBox}>
                <View style={styles.legendRow}>
                  <View style={[styles.legendSwatch, { backgroundColor: '#000000' }]} />
                  <Text style={styles.legendLabel}>App SQLite DB</Text>
                </View>
                <Text style={styles.storageSize}>1.2 GB</Text>
                <Text style={styles.storageSub}>Inspection Schema v14</Text>
              </View>

              <View style={styles.storageBox}>
                <View style={styles.legendRow}>
                  <View style={[styles.legendSwatch, { backgroundColor: '#fea619' }]} />
                  <Text style={styles.legendLabel}>Media Storage</Text>
                </View>
                <Text style={styles.storageSize}>840 MB</Text>
                <Text style={styles.storageSub}>142 photos queued</Text>
              </View>
            </View>

            <View style={styles.storageFooter}>
              <View style={styles.rowGapXs}>
                <MaterialIcons name="shield" size={18} color="#009668" />
                <Text style={styles.safeText}>Safe for extended field logging</Text>
              </View>
              <TouchableOpacity
                style={styles.manageBtn}
                onPress={() => navigation.navigate('MainTabs', { screen: 'Sync' })}
              >
                <Text style={styles.manageText}>Manage</Text>
                <MaterialIcons name="chevron-right" size={18} color="#000000" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Sync Preferences */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <View style={styles.rowGapXs}>
              <MaterialIcons name="sync" size={20} color="#000000" />
              <Text style={styles.sectionTitle}>Sync Preferences</Text>
            </View>
            <TouchableOpacity onPress={() => Alert.alert('Sync', 'Sync preferences refreshed.')}>
              <MaterialIcons name="refresh" size={18} color="#000000" />
            </TouchableOpacity>
          </View>

          <View style={styles.listCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Automatic Sync</Text>
                <Text style={styles.settingSub}>
                  Push pending structural logs immediately on network reconnect
                </Text>
              </View>
              <Switch
                value={autoSync}
                onValueChange={setAutoSync}
                trackColor={{ false: '#dce9ff', true: '#131b2e' }}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Wi-Fi Only Media Upload</Text>
                <Text style={styles.settingSub}>
                  Defer high-res specimen photos to base station WLAN
                </Text>
              </View>
              <Switch
                value={wifiOnly}
                onValueChange={setWifiOnly}
                trackColor={{ false: '#dce9ff', true: '#131b2e' }}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Background Interval</Text>
                <Text style={styles.settingSub}>Scheduled queue daemon</Text>
              </View>
              <View style={styles.intervalBadge}>
                <Text style={styles.intervalText}>EVERY 15 MIN</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={[styles.settingRow, { backgroundColor: '#eff4ff' }]}>
              <View style={styles.rowGapXs}>
                <MaterialIcons name="cloud-done" size={18} color="#009668" />
                <Text style={styles.lastSyncLabel}>Last successful push</Text>
              </View>
              <Text style={styles.lastSyncValue}>{syncHistory[0]?.time ?? 'Ready'}</Text>
            </View>
          </View>
        </View>

        {/* Application & Security */}
        <View style={styles.sectionBlock}>
          <View style={styles.rowGapXs}>
            <MaterialIcons name="security" size={20} color="#000000" />
            <Text style={styles.sectionTitle}>Application &amp; Security</Text>
          </View>

          <View style={styles.listCard}>
            <View style={styles.settingRow}>
              <View style={styles.iconSettingLeft}>
                <MaterialIcons name="fingerprint" size={22} color="#45464d" />
                <View style={styles.settingTextCol}>
                  <Text style={styles.settingTitle}>Biometric Terminal Unlock</Text>
                  <Text style={styles.settingSub}>Quick gloved fingerprint authentication</Text>
                </View>
              </View>
              <Switch
                value={biometrics}
                onValueChange={setBiometrics}
                trackColor={{ false: '#dce9ff', true: '#131b2e' }}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.iconSettingLeft}>
                <MaterialIcons name="notifications-active" size={22} color="#45464d" />
                <View style={styles.settingTextCol}>
                  <Text style={styles.settingTitle}>Field Conflict Notifications</Text>
                  <Text style={styles.settingSub}>Urgent RFI rejections &amp; test flags</Text>
                </View>
              </View>
              <Switch
                value={conflictNotifs}
                onValueChange={setConflictNotifs}
                trackColor={{ false: '#dce9ff', true: '#131b2e' }}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.iconSettingLeft}>
                <MaterialIcons name="my-location" size={22} color="#45464d" />
                <View style={styles.settingTextCol}>
                  <Text style={styles.settingTitle}>GNSS Accuracy Threshold</Text>
                  <Text style={styles.settingSub}>RTK Satellite Lock enabled</Text>
                </View>
              </View>
              <View style={styles.gnssPill}>
                <Text style={styles.gnssText}>±0.4m</Text>
                <MaterialIcons name="check-circle" size={15} color="#009668" />
              </View>
            </View>

            <View style={styles.divider} />

            <View style={[styles.settingRow, { backgroundColor: '#eff4ff' }]}>
              <View style={styles.iconSettingLeft}>
                <MaterialIcons name="info" size={22} color="#45464d" />
                <View style={styles.settingTextCol}>
                  <Text style={styles.settingTitle}>Build Specifications</Text>
                  <Text style={styles.settingSub}>SiteInspect / Rowdic Core Engine</Text>
                </View>
              </View>
              <Text style={styles.buildVer}>v1.0.0 (B-412)</Text>
            </View>
          </View>
        </View>

        {/* Terminal Session / Handover */}
        <View style={styles.handoverBlock}>
          <View style={styles.unsyncedBanner}>
            <MaterialIcons
              name={syncQueue.length > 0 ? 'warning' : 'check-circle'}
              size={22}
              color={syncQueue.length > 0 ? '#855300' : '#009668'}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.unsyncedTitle}>
                {syncQueue.length > 0
                  ? `${syncQueue.length} Unsynced Record${syncQueue.length > 1 ? 's' : ''} in Queue`
                  : 'All Records Synchronized'}
              </Text>
              <Text style={styles.unsyncedSub}>
                {syncQueue.length > 0
                  ? 'Sync database prior to terminal handover or shift changeover.'
                  : 'Safe for shift changeover or device handoff.'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={async () => {
              await signOut();
              navigation.replace('SignIn');
            }}
            activeOpacity={0.85}
          >
            <MaterialIcons name="logout" size={20} color="#ba1a1a" />
            <Text style={styles.logoutText}>Log Out of Terminal</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9ff' },
  scrollContent: { padding: spacing.md, gap: 16, paddingBottom: spacing.xl },
  profileCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: spacing.md,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  profileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  profileLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  avatarWrap: { position: 'relative' },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#131b2e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#ffffff', fontSize: 19, fontWeight: '700' },
  onlineBadgeDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#009668',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  name: { fontSize: 20, fontWeight: '700', color: '#0b1c30' },
  roleMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  engBadge: { backgroundColor: '#e5eeff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  engBadgeText: { fontSize: 11, fontWeight: '700', color: '#0b1c30' },
  roleText: { fontSize: 13, fontWeight: '600', color: '#45464d' },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff4ff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  editBtnText: { fontSize: 11, fontWeight: '700', color: '#0b1c30' },
  emailBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eff4ff',
    borderRadius: 8,
    padding: 10,
  },
  emailText: { fontSize: 13, fontWeight: '600', color: '#0b1c30', flex: 1 },
  sectionBlock: { gap: 8 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGapXs: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 19, fontWeight: '700', color: '#0b1c30' },
  healthyRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  healthyText: { fontSize: 11, fontWeight: '700', color: '#009668' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: spacing.md,
    gap: 12,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  capLabel: { fontSize: 13, fontWeight: '600', color: '#45464d' },
  capValue: { fontSize: 13, fontWeight: '700', color: '#0b1c30' },
  barTrack: {
    height: 12,
    backgroundColor: '#e5eeff',
    borderRadius: 999,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  storageGrid: { flexDirection: 'row', gap: 8 },
  storageBox: { flex: 1, backgroundColor: '#eff4ff', padding: 10, borderRadius: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  legendSwatch: { width: 10, height: 10, borderRadius: 2 },
  legendLabel: { fontSize: 11, fontWeight: '700', color: '#45464d' },
  storageSize: { fontSize: 15, fontWeight: '700', color: '#0b1c30' },
  storageSub: { fontSize: 11, color: '#45464d', marginTop: 2 },
  storageFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e5eeff',
  },
  safeText: { fontSize: 13, fontWeight: '600', color: '#0b1c30' },
  manageBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  manageText: { fontSize: 13, fontWeight: '700', color: '#000000' },
  listCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    gap: 12,
  },
  iconSettingLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  settingTextCol: { flex: 1 },
  settingTitle: { fontSize: 15, fontWeight: '600', color: '#0b1c30' },
  settingSub: { fontSize: 13, color: '#45464d', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#e5eeff' },
  intervalBadge: { backgroundColor: '#e5eeff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 4 },
  intervalText: { fontSize: 11, fontWeight: '700', color: '#0b1c30' },
  lastSyncLabel: { fontSize: 13, fontWeight: '600', color: '#45464d' },
  lastSyncValue: { fontSize: 13, fontWeight: '700', color: '#0b1c30' },
  gnssPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#e5eeff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  gnssText: { fontSize: 13, fontWeight: '700', color: '#0b1c30' },
  buildVer: { fontSize: 11, fontWeight: '700', color: '#45464d' },
  handoverBlock: { gap: 12, paddingTop: 4 },
  unsyncedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255, 221, 184, 0.55)',
    padding: 12,
    borderRadius: 12,
  },
  unsyncedTitle: { fontSize: 13, fontWeight: '700', color: '#2a1700' },
  unsyncedSub: { fontSize: 12, fontWeight: '600', color: '#653e00', marginTop: 1 },
  logoutBtn: {
    height: 52,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: '#ba1a1a' },
});
