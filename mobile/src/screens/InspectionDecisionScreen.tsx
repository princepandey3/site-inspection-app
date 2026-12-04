import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Image,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { colors, radius, spacing } from '../theme/theme';
import { useInspectionStore } from '../context/InspectionContext';
import type { OfflinePhotoRecord } from '../services/offlineStore';

type Props = NativeStackScreenProps<RootStackParamList, 'InspectionDecision'>;

type DecisionType = 'approve' | 'reject';

function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function InspectionDecisionScreen({ route, navigation }: Props) {
  const { rfiId, notes: routeNotes, photos: routePhotos, gps: routeGps } = route.params;
  const { rfis, isOnline, saveInspectionOffline } = useInspectionStore();
  const rfi = rfis.find((item) => item.id === rfiId);

  const evidencePhotos = routePhotos ?? [];
  const capturedNotes =
    routeNotes ??
    'Subgrade surface inspected across chainage 2+000 to 2+500. Roller passes verified; moisture content within allowable 2% OMC tolerance.';
  const capturedGps = routeGps ?? {
    lat: rfi?.targetLat ?? 28.6139,
    lng: rfi?.targetLng ?? 77.209,
    accuracyMeters: 2.4,
  };

  const gpsDistanceFromTarget = useMemo(() => {
    if (rfi?.targetLat == null || rfi?.targetLng == null) return 0;
    return Math.round(
      distanceMeters(capturedGps.lat, capturedGps.lng, rfi.targetLat, rfi.targetLng)
    );
  }, [capturedGps.lat, capturedGps.lng, rfi?.targetLat, rfi?.targetLng]);

  const gpsDeviationRequired = gpsDistanceFromTarget > 200;

  const [decision, setDecision] = useState<DecisionType>('approve');
  const [rejectionReason, setRejectionReason] = useState('');
  const [gpsDeviationReason, setGpsDeviationReason] = useState('');
  const [auditConfirmed, setAuditConfirmed] = useState(true);
  const [saveState, setSaveState] = useState<'idle' | 'stamping' | 'saved'>('idle');
  const [previewPhoto, setPreviewPhoto] = useState<{
    url: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  const handleSaveOfflineDecision = async () => {
    if (!auditConfirmed) {
      Alert.alert(
        'Confirmation Required',
        'Please confirm that the inspection information is accurate before saving.'
      );
      return;
    }

    if (decision === 'reject' && !rejectionReason.trim()) {
      Alert.alert(
        'Rejection Reason Required',
        'A mandatory Rejection Reason must be provided before issuing an NCR / Rejection.'
      );
      return;
    }

    if (gpsDeviationRequired && !gpsDeviationReason.trim()) {
      Alert.alert(
        'GPS Deviation Reason Required',
        `Captured location is ${gpsDistanceFromTarget} m from the RFI site (>200 m). Please type a reason.`
      );
      return;
    }

    setSaveState('stamping');
    await saveInspectionOffline({
      clientInspectionId: `insp-${rfiId}-${Date.now()}`,
      rfiCode: rfiId,
      clientRfiVersion: rfi?.version ?? 1,
      notes: capturedNotes,
      decision: decision === 'approve' ? 'Approved' : 'Rejected',
      rejectionReason: decision === 'reject' ? rejectionReason.trim() : undefined,
      deviceCapturedAt: new Date().toISOString(),
      gps: {
        lat: capturedGps.lat,
        lng: capturedGps.lng,
        accuracyMeters: capturedGps.accuracyMeters,
        deviationReason: gpsDeviationRequired ? gpsDeviationReason.trim() : undefined,
      },
      photos: evidencePhotos,
    });

    setSaveState('saved');
    Alert.alert(
      'Decision Stored Locally',
      isOnline
        ? `Inspection for ${rfiId} saved to persistent queue and syncing with server.`
        : `Decision for ${rfiId} stored persistently on phone disk (${evidencePhotos.length} photos). It will sync automatically when 4G/Wi-Fi returns.`,
      [
        {
          text: 'OK',
          onPress: () => navigation.navigate('MainTabs', { screen: 'MyRFIs' }),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backIconBtn}
          accessibilityLabel="Go back"
        >
          <MaterialIcons name="arrow-back" size={24} color="#0b1c30" />
        </TouchableOpacity>
        <View style={styles.headerTitleCol}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Inspection Decision
          </Text>
          <View style={styles.headerIdRow}>
            <View style={styles.rfiIdChip}>
              <Text style={styles.rfiIdChipText}>{rfiId}</Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Offline Notification Strip */}
        <View style={styles.offlineStrip}>
          <View style={styles.offlineIconBox}>
            <MaterialIcons name="cloud-off" size={22} color="#855300" />
          </View>
          <View style={styles.offlineTextCol}>
            <Text style={styles.offlineOverline}>LOCAL STORAGE ACTIVE</Text>
            <Text style={styles.offlineBody}>
              You are offline. Your decision will be securely saved on this device and synchronized
              later.
            </Text>
          </View>
        </View>

        {/* 2. Inspection Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View style={styles.rowGapXs}>
              <MaterialIcons name="assignment-turned-in" size={20} color="#000000" />
              <Text style={styles.summaryTitle}>Inspection Summary</Text>
            </View>
            <View style={styles.revBadge}>
              <Text style={styles.revBadgeText}>REV-01</Text>
            </View>
          </View>

          <View style={styles.summaryBody}>
            <View style={styles.metricsRow}>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>PACKAGE</Text>
                <Text style={styles.metricValue} numberOfLines={1}>
                  {rfi?.section ?? 'Highway Package A'}
                </Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>LAYER</Text>
                <Text style={styles.metricValue} numberOfLines={1}>
                  {rfi?.layer ?? 'Subgrade (Layer 1)'}
                </Text>
              </View>
            </View>

            <View style={styles.chainageCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.metricLabel}>CHAINAGE SCOPE</Text>
                <Text style={styles.spanLabel}>Field Check</Text>
              </View>
              <View style={styles.chainageValueRow}>
                <MaterialIcons name="linear-scale" size={16} color="#855300" />
                <Text style={styles.chainageValue}>
                  {rfi?.chainage ?? 'STA 2+000 → STA 2+500'}
                </Text>
              </View>
            </View>

            {/* GPS Verification Tag */}
            <View style={styles.gpsTagRow}>
              <View style={styles.gpsLeft}>
                <MaterialIcons
                  name={gpsDeviationRequired ? 'warning' : 'verified'}
                  size={18}
                  color={gpsDeviationRequired ? '#855300' : '#009668'}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.gpsVerifiedTitle}>
                    {gpsDeviationRequired
                      ? `GPS Deviation (${gpsDistanceFromTarget}m > 200m)`
                      : 'GPS Geotag Verified'}
                  </Text>
                  <Text style={styles.gpsCoords} numberOfLines={1}>
                    {capturedGps.lat.toFixed(4)}° N, {capturedGps.lng.toFixed(4)}° E
                  </Text>
                </View>
              </View>
              <View style={styles.accuracyPill}>
                <Text style={styles.accuracyText}>±{capturedGps.accuracyMeters ?? 2.4}m</Text>
              </View>
            </View>

            {/* Notes Preview */}
            <View style={styles.notesPreviewCard}>
              <View style={styles.notesPreviewHeader}>
                <MaterialIcons name="notes" size={16} color="#45464d" />
                <Text style={styles.metricLabel}>FIELD LOG SNIPPET</Text>
              </View>
              <Text style={styles.notesSnippet}>{capturedNotes}</Text>
            </View>
          </View>
        </View>

        {/* 3. Photo Evidence Section */}
        <View style={styles.sectionBlock}>
          <View style={styles.rowBetween}>
            <View style={styles.rowGapXs}>
              <MaterialIcons name="photo-library" size={20} color="#45464d" />
              <Text style={styles.sectionTitleMd}>Photo Evidence</Text>
              <Text style={styles.capturedCount}>({evidencePhotos.length} Captured)</Text>
            </View>
            <TouchableOpacity
              onPress={() =>
                Alert.alert('Photo Evidence', `Viewing ${evidencePhotos.length} site photos.`)
              }
            >
              <Text style={styles.viewAllLink}>View All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.evidenceGrid}>
            {evidencePhotos.map((photo, idx) => (
              <TouchableOpacity
                key={`${photo.clientPhotoId}-${idx}`}
                style={styles.evidenceCard}
                activeOpacity={0.85}
                onPress={() =>
                  setPreviewPhoto({
                    url: photo.localUri,
                    title: photo.label,
                    subtitle: photo.chainageTag,
                  })
                }
              >
                <Image
                  source={{ uri: photo.localUri }}
                  style={styles.evidencePlaceholder}
                  resizeMode="cover"
                />
                <View style={styles.evidenceCaption}>
                  <Text style={styles.evidenceChainage} numberOfLines={1}>
                    {photo.chainageTag}
                  </Text>
                  <Text style={styles.evidenceLabel} numberOfLines={1}>
                    {photo.label}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 4. Final Decision Section */}
        <View style={styles.sectionBlock}>
          <View>
            <Text style={styles.decisionHeading}>Final Inspection Decision</Text>
            <Text style={styles.decisionSub}>Select determination for {rfiId}</Text>
          </View>

          <View style={styles.toggleRow}>
            {/* APPROVE CARD */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setDecision('approve')}
              style={[
                styles.decisionCard,
                decision === 'approve' ? styles.approveActive : styles.decisionInactive,
              ]}
            >
              <View style={styles.rowBetween}>
                <Text
                  style={[
                    styles.decisionLabel,
                    { color: decision === 'approve' ? '#002113' : '#0b1c30' },
                  ]}
                >
                  APPROVE
                </Text>
                <MaterialIcons
                  name="check-circle"
                  size={26}
                  color={decision === 'approve' ? '#009668' : '#009668'}
                />
              </View>
              <Text
                style={[
                  styles.decisionDesc,
                  { color: decision === 'approve' ? '#002113' : '#45464d' },
                ]}
              >
                Work conforms to highway specs &amp; compaction criteria.
              </Text>
            </TouchableOpacity>

            {/* REJECT CARD */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setDecision('reject')}
              style={[
                styles.decisionCard,
                decision === 'reject' ? styles.rejectActive : styles.decisionInactive,
              ]}
            >
              <View style={styles.rowBetween}>
                <Text
                  style={[
                    styles.decisionLabel,
                    { color: decision === 'reject' ? '#ffffff' : '#0b1c30' },
                  ]}
                >
                  REJECT
                </Text>
                <MaterialIcons
                  name="cancel"
                  size={26}
                  color={decision === 'reject' ? '#ffffff' : '#ba1a1a'}
                />
              </View>
              <Text
                style={[
                  styles.decisionDesc,
                  { color: decision === 'reject' ? '#ffffff' : '#45464d' },
                ]}
              >
                Work non-compliant; rework &amp; re-inspection required.
              </Text>
            </TouchableOpacity>
          </View>

          {/* Dynamic GPS Deviation Reason Box (>200m Rule - Variant B) */}
          {gpsDeviationRequired && (
            <View style={styles.rejectionBox}>
              <View style={styles.rowBetween}>
                <View style={styles.rowGapXs}>
                  <MaterialIcons name="wrong-location" size={18} color="#855300" />
                  <Text style={styles.rejectionLabel}>GPS Deviation Reason *</Text>
                </View>
                <View style={styles.mandatoryBadge}>
                  <Text style={styles.mandatoryText}>&gt;200M FLAG</Text>
                </View>
              </View>

              <TextInput
                style={styles.rejectionInput}
                value={gpsDeviationReason}
                onChangeText={setGpsDeviationReason}
                multiline
                placeholder={`Location is ${gpsDistanceFromTarget}m away from RFI marker. Explain reason...`}
                placeholderTextColor="#76777d"
              />
            </View>
          )}

          {/* Dynamic Rejection Reason Box */}
          {decision === 'reject' && (
            <View style={styles.rejectionBox}>
              <View style={styles.rowBetween}>
                <View style={styles.rowGapXs}>
                  <MaterialIcons name="report-problem" size={18} color="#ba1a1a" />
                  <Text style={styles.rejectionLabel}>Rejection Reason *</Text>
                </View>
                <View style={styles.mandatoryBadge}>
                  <Text style={styles.mandatoryText}>MANDATORY</Text>
                </View>
              </View>

              <TextInput
                style={styles.rejectionInput}
                value={rejectionReason}
                onChangeText={setRejectionReason}
                multiline
                placeholder="Explain why this inspection is rejected..."
                placeholderTextColor="#76777d"
              />

              <Text style={styles.rejectionHelper}>
                Specific non-conformity report (NCR) chainage markers and corrective actions
                required.
              </Text>
            </View>
          )}
        </View>

        {/* 5. Confirmation Checkbox & Statutory Audit Warning */}
        <View style={styles.auditSection}>
          <TouchableOpacity
            style={styles.checkboxCard}
            activeOpacity={0.85}
            onPress={() => setAuditConfirmed(!auditConfirmed)}
          >
            <View style={[styles.checkboxBox, auditConfirmed && styles.checkboxBoxChecked]}>
              {auditConfirmed && <MaterialIcons name="check" size={18} color="#ffffff" />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.checkboxText}>
                I confirm that the inspection information and field verification is accurate.
              </Text>
              <View style={styles.inspectorBadgeRow}>
                <MaterialIcons name="badge" size={14} color="#45464d" />
                <Text style={styles.inspectorBadgeText}>
                  Rahul Sharma (Lead QA Inspector • ID: QA-9810)
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.statutoryWarning}>
            <MaterialIcons name="warning" size={22} color="#855300" style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.statutoryOverline}>STATUTORY AUDIT NOTICE</Text>
              <Text style={styles.statutoryBody}>
                Once saved, this decision is digitally stamped and cannot be silently changed or
                deleted offline. Any subsequent modification requires an official revision ticket.
              </Text>
            </View>
          </View>
        </View>

        {/* 6. Bottom Action Controls & Local Storage Indicator */}
        <View style={styles.bottomControls}>
          <TouchableOpacity
            style={[
              styles.saveDecisionBtn,
              saveState === 'saved' && { backgroundColor: '#009668' },
            ]}
            onPress={handleSaveOfflineDecision}
            disabled={saveState !== 'idle'}
            activeOpacity={0.85}
          >
            <MaterialIcons
              name={
                saveState === 'stamping'
                  ? 'sync'
                  : saveState === 'saved'
                  ? 'check-circle'
                  : 'save'
              }
              size={20}
              color="#ffffff"
            />
            <Text style={styles.saveDecisionText}>
              {saveState === 'stamping'
                ? 'Stamping Offline...'
                : saveState === 'saved'
                ? 'Saved Successfully!'
                : 'Save Decision Offline'}
            </Text>
          </TouchableOpacity>

          <View style={styles.microFooterRow}>
            <View style={styles.pulseDot} />
            <Text style={styles.microFooterText}>
              Auto-saved to Local Storage (SQLite Encrypted)
            </Text>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={Boolean(previewPhoto)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewPhoto(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(11, 28, 48, 0.94)',
            paddingHorizontal: 16,
            paddingVertical: 36,
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#ffffff' }} numberOfLines={1}>
                {previewPhoto?.title}
              </Text>
              {previewPhoto?.subtitle && (
                <Text style={{ fontSize: 12, color: '#fea619', marginTop: 2 }}>
                  {previewPhoto.subtitle}
                </Text>
              )}
            </View>
            <TouchableOpacity
              onPress={() => setPreviewPhoto(null)}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: 'rgba(255,255,255,0.16)',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <MaterialIcons name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>
          {previewPhoto && (
            <Image
              source={{ uri: previewPhoto.url }}
              style={{ flex: 1, width: '100%', marginVertical: 16 }}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9ff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    backgroundColor: '#f8f9ff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5eeff',
    gap: 10,
  },
  backIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: '#e5eeff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleCol: { flex: 1 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#0b1c30', letterSpacing: -0.2 },
  headerIdRow: { flexDirection: 'row', marginTop: 3 },
  rfiIdChip: {
    backgroundColor: '#dce9ff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  rfiIdChipText: { fontSize: 11, fontWeight: '700', color: '#45464d' },
  scrollContent: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  offlineStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: '#ffddb8',
    borderRadius: 10,
  },
  offlineIconBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: 'rgba(133, 83, 0, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  offlineTextCol: { flex: 1 },
  offlineOverline: { fontSize: 11, fontWeight: '700', color: '#855300', letterSpacing: 0.6 },
  offlineBody: { fontSize: 13, fontWeight: '600', color: '#2a1700', lineHeight: 18, marginTop: 2 },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e5eeff',
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    backgroundColor: '#e5eeff',
  },
  summaryTitle: { fontSize: 18, fontWeight: '700', color: '#0b1c30' },
  revBadge: {
    backgroundColor: '#dce9ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  revBadgeText: { fontSize: 11, fontWeight: '700', color: '#45464d' },
  summaryBody: { padding: spacing.md, gap: 10 },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricCell: {
    flex: 1,
    backgroundColor: '#eff4ff',
    padding: 8,
    borderRadius: 6,
  },
  metricLabel: { fontSize: 10, fontWeight: '700', color: '#45464d', letterSpacing: 0.5 },
  metricValue: { fontSize: 14, fontWeight: '700', color: '#0b1c30', marginTop: 2 },
  chainageCard: {
    backgroundColor: '#eff4ff',
    padding: 10,
    borderRadius: 6,
  },
  spanLabel: { fontSize: 12, fontWeight: '700', color: '#0b1c30' },
  chainageValueRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  chainageValue: { fontSize: 15, fontWeight: '700', color: '#0b1c30' },
  gpsTagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#eff4ff',
    padding: 10,
    borderRadius: 6,
    gap: 8,
  },
  gpsLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  gpsVerifiedTitle: { fontSize: 11, fontWeight: '700', color: '#009668' },
  gpsCoords: { fontSize: 11, fontWeight: '600', color: '#45464d', marginTop: 1 },
  accuracyPill: {
    backgroundColor: '#e5eeff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  accuracyText: { fontSize: 11, fontWeight: '700', color: '#0b1c30' },
  notesPreviewCard: {
    backgroundColor: '#eff4ff',
    padding: 12,
    borderRadius: 8,
    gap: 4,
  },
  notesPreviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  notesSnippet: {
    fontSize: 13,
    fontWeight: '500',
    fontStyle: 'italic',
    color: '#0b1c30',
    lineHeight: 20,
  },
  sectionBlock: { gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGapXs: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitleMd: { fontSize: 18, fontWeight: '700', color: '#0b1c30' },
  capturedCount: { fontSize: 11, fontWeight: '700', color: '#45464d' },
  viewAllLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#000000',
    textDecorationLine: 'underline',
  },
  evidenceGrid: { flexDirection: 'row', gap: 8 },
  evidenceCard: {
    flex: 1,
    height: 112,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#dce9ff',
    justifyContent: 'flex-end',
  },
  evidencePlaceholder: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  evidenceCaption: {
    backgroundColor: 'rgba(0,0,0,0.78)',
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  evidenceChainage: { fontSize: 11, fontWeight: '700', color: '#ffffff' },
  evidenceLabel: { fontSize: 10, fontWeight: '600', color: '#bec6e0' },
  decisionHeading: { fontSize: 22, fontWeight: '700', color: '#0b1c30' },
  decisionSub: { fontSize: 13, fontWeight: '600', color: '#45464d', marginTop: 2 },
  toggleRow: { flexDirection: 'row', gap: 10 },
  decisionCard: {
    flex: 1,
    minHeight: 116,
    padding: 12,
    borderRadius: 10,
    justifyContent: 'space-between',
  },
  approveActive: {
    backgroundColor: '#6ffbbe',
    borderWidth: 2,
    borderColor: '#009668',
    borderBottomWidth: 5,
    borderBottomColor: '#005236',
  },
  rejectActive: {
    backgroundColor: '#ba1a1a',
    borderWidth: 2,
    borderColor: '#ba1a1a',
    borderBottomWidth: 5,
    borderBottomColor: '#780000',
  },
  decisionInactive: {
    backgroundColor: '#e5eeff',
    opacity: 0.85,
  },
  decisionLabel: { fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  decisionDesc: { fontSize: 12, fontWeight: '600', lineHeight: 17, marginTop: 8 },
  rejectionBox: {
    backgroundColor: '#ffdad6',
    borderRadius: 10,
    padding: 12,
    gap: 8,
    marginTop: 4,
  },
  rejectionLabel: { fontSize: 13, fontWeight: '700', color: '#93000a' },
  mandatoryBadge: {
    backgroundColor: '#ba1a1a',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  mandatoryText: { fontSize: 10, fontWeight: '700', color: '#ffffff' },
  rejectionInput: {
    backgroundColor: '#ffffff',
    borderRadius: 6,
    padding: 10,
    minHeight: 76,
    textAlignVertical: 'top',
    fontSize: 14,
    color: '#0b1c30',
  },
  rejectionHelper: { fontSize: 11, fontWeight: '600', color: '#93000a' },
  auditSection: { gap: 10, marginTop: 4 },
  checkboxCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5eeff',
  },
  checkboxBox: {
    width: 26,
    height: 26,
    borderRadius: 5,
    backgroundColor: '#dce9ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  checkboxBoxChecked: { backgroundColor: '#000000' },
  checkboxText: { fontSize: 13, fontWeight: '700', color: '#0b1c30', lineHeight: 19 },
  inspectorBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  inspectorBadgeText: { fontSize: 11, fontWeight: '600', color: '#45464d' },
  statutoryWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#ffddb8',
    padding: 12,
    borderRadius: 10,
  },
  statutoryOverline: { fontSize: 11, fontWeight: '700', color: '#855300', letterSpacing: 0.5 },
  statutoryBody: { fontSize: 12, fontWeight: '500', color: '#2a1700', lineHeight: 17, marginTop: 2 },
  bottomControls: { gap: 10, marginTop: 4 },
  saveDecisionBtn: {
    height: 52,
    borderRadius: 10,
    backgroundColor: '#000000',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 3,
    borderBottomColor: '#131b2e',
  },
  saveDecisionText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  microFooterRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  pulseDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#009668' },
  microFooterText: { fontSize: 11, fontWeight: '700', color: '#45464d' },
});
