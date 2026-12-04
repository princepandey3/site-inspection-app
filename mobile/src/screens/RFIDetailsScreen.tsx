import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { spacing } from '../theme/theme';
import { USER_PROFILE } from '../data/mockData';
import { useInspectionStore } from '../context/InspectionContext';
import { fetchMobileRFIDetail } from '../services/api';

type Props = NativeStackScreenProps<RootStackParamList, 'RFIDetails'>;

export default function RFIDetailsScreen({ route, navigation }: Props) {
  const { rfiId } = route.params;
  const { rfis, isOnline } = useInspectionStore();
  const cachedRfi = rfis.find((item) => item.id === rfiId) || rfis[0];
  const [liveRfi, setLiveRfi] = useState(cachedRfi);
  const [failedPhotoKeys, setFailedPhotoKeys] = useState<Record<string, boolean>>({});
  const [previewPhoto, setPreviewPhoto] = useState<{
    url: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  useEffect(() => {
    setLiveRfi((prev) => ({
      ...cachedRfi,
      engineerPhotos: prev?.id === cachedRfi.id ? prev.engineerPhotos : cachedRfi.engineerPhotos,
      conflictResolution:
        prev?.id === cachedRfi.id ? prev.conflictResolution : cachedRfi.conflictResolution,
      rejectionReason:
        prev?.id === cachedRfi.id ? prev.rejectionReason : cachedRfi.rejectionReason,
      inspectionNotes:
        prev?.id === cachedRfi.id ? prev.inspectionNotes : cachedRfi.inspectionNotes,
    }));
  }, [cachedRfi]);

  useFocusEffect(
    useCallback(() => {
      if (!isOnline || !rfiId) return;
      let active = true;
      fetchMobileRFIDetail(rfiId)
        .then((fresh) => {
          if (active && fresh) {
            setLiveRfi(fresh);
            setFailedPhotoKeys({});
          }
        })
        .catch(() => {
          // Offline / fallback to cached RFI
        });
      return () => {
        active = false;
      };
    }, [rfiId, isOnline])
  );

  const rfi = liveRfi;
  const contractorPhotos = rfi.contractorPhotos ?? [];
  const engineerPhotos = rfi.engineerPhotos ?? [];

  const renderPhotoCarousel = (
    items: Array<{
      clientPhotoId: string;
      url: string;
      title: string;
      filename: string;
      chainageTag?: string;
    }>
  ) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.photosRail}
    >
      {items.map((photo, idx) => {
        const photoKey = `${photo.clientPhotoId}-${idx}`;
        const failed = Boolean(failedPhotoKeys[photoKey]);
        return (
          <TouchableOpacity
            key={photoKey}
            style={styles.photoCard}
            activeOpacity={0.85}
            onPress={() =>
              setPreviewPhoto({
                url: photo.url,
                title: photo.title,
                subtitle: photo.chainageTag || rfi.chainage,
              })
            }
          >
            <View style={styles.photoThumb}>
              {failed ? (
                <View
                  style={{
                    flex: 1,
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 4,
                    padding: 8,
                  }}
                >
                  <MaterialIcons name="broken-image" size={28} color="#45464d" />
                  <Text style={{ fontSize: 11, fontWeight: '600', color: '#45464d' }}>
                    Photo unavailable
                  </Text>
                </View>
              ) : (
                <Image
                  source={{ uri: photo.url }}
                  style={styles.photoImg}
                  resizeMode="cover"
                  onError={() =>
                    setFailedPhotoKeys((prev) => ({ ...prev, [photoKey]: true }))
                  }
                />
              )}
              <View style={styles.chainagePill}>
                <Text style={styles.chainagePillText}>
                  {photo.chainageTag || rfi.chainage}
                </Text>
              </View>
            </View>
            <View style={styles.photoInfo}>
              <Text style={styles.photoTitle} numberOfLines={1}>
                {photo.title}
              </Text>
              <Text style={styles.photoSub} numberOfLines={1}>
                {photo.filename}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
      {/* Top App Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityLabel="Back"
        >
          <MaterialIcons name="arrow-back" size={24} color="#0b1c30" />
        </TouchableOpacity>
        <View style={styles.headerTextCol}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            RFI Details
          </Text>
          <View style={styles.headerIdRow}>
            <Text style={styles.headerIdLabel}>RFI ID:</Text>
            <Text style={styles.headerIdValue}>{rfi.id}</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Primary RFI Identifier Header Card */}
        <View style={styles.card}>
          <View style={styles.ticketTopRow}>
            <View>
              <View style={styles.ticketPill}>
                <Text style={styles.ticketPillText}>TICKET</Text>
              </View>
              <Text style={styles.ticketId}>{rfi.id}</Text>
            </View>
            <View style={styles.badgesRow}>
              <View
                style={[
                  styles.submittedPill,
                  rfi.status === 'Rejected' || rfi.status === 'Overdue'
                    ? { backgroundColor: '#ffdad6' }
                    : rfi.status === 'Approved'
                    ? { backgroundColor: '#6ffbbe' }
                    : rfi.status === 'Inspected'
                    ? { backgroundColor: '#dce9ff' }
                    : undefined,
                ]}
              >
                <MaterialIcons
                  name={
                    rfi.status === 'Rejected'
                      ? 'cancel'
                      : rfi.status === 'Approved'
                      ? 'check-circle'
                      : rfi.status === 'Overdue'
                      ? 'warning'
                      : 'schedule'
                  }
                  size={14}
                  color={
                    rfi.status === 'Rejected' || rfi.status === 'Overdue'
                      ? '#93000a'
                      : rfi.status === 'Approved'
                      ? '#002113'
                      : rfi.status === 'Inspected'
                      ? '#0b1c30'
                      : '#2a1700'
                  }
                />
                <Text
                  style={[
                    styles.submittedText,
                    rfi.status === 'Rejected' || rfi.status === 'Overdue'
                      ? { color: '#93000a' }
                      : rfi.status === 'Approved'
                      ? { color: '#002113' }
                      : rfi.status === 'Inspected'
                      ? { color: '#0b1c30' }
                      : undefined,
                  ]}
                >
                  {rfi.status}
                </Text>
              </View>
              <View style={styles.versionPill}>
                <Text style={styles.versionText}>v{rfi.version ?? 1}</Text>
              </View>
            </View>
          </View>
          <Text style={styles.corridorSub}>
            {rfi.section}
            {rfi.projectName ? ` • ${rfi.projectName}` : ''}
          </Text>
        </View>

        {/* RFI Core Attributes & Scope Card */}
        <View style={[styles.card, { gap: 14 }]}>
          {/* Key Metric Pills */}
          <View style={styles.metricsGrid}>
            <View style={styles.metricBox}>
              <View style={styles.metricLabelRow}>
                <MaterialIcons name="alt-route" size={16} color="#45464d" />
                <Text style={styles.metricLabel}>CHAINAGE SPAN</Text>
              </View>
              <Text style={styles.metricValue}>{rfi.chainage}</Text>
              <Text style={styles.metricSubAmber}>
                {rfi.lengthMetres ?? 500} Linear Meters
              </Text>
            </View>

            <View style={styles.metricBox}>
              <View style={styles.metricLabelRow}>
                <MaterialIcons name="layers" size={16} color="#45464d" />
                <Text style={styles.metricLabel}>STRUCTURAL LAYER</Text>
              </View>
              <Text style={styles.metricValue} numberOfLines={2}>
                {rfi.layer}
              </Text>
              <Text style={styles.metricSubMuted}>Inspection Scope</Text>
            </View>
          </View>

          {/* Description Block */}
          <View style={styles.scopeBox}>
            <View style={styles.metricLabelRow}>
              <MaterialIcons name="notes" size={18} color="#45464d" />
              <Text style={styles.metricLabel}>SCOPE STATEMENT</Text>
            </View>
            <Text style={styles.scopeText}>
              {rfi.description || 'No description provided.'}
            </Text>
          </View>

          {/* Submission Metadata Grid */}
          <View style={styles.metaGrid}>
            <View style={styles.metaCol}>
              <Text style={styles.metricLabel}>CONTRACTOR</Text>
              <Text style={styles.metaVal}>{rfi.contractor}</Text>
              <Text style={styles.metaSub}>Registered Submitter</Text>
            </View>
            <View style={styles.metaCol}>
              <Text style={styles.metricLabel}>LOGGED TIMESTAMP</Text>
              <Text style={styles.metaVal}>{rfi.timeLabel}</Text>
              <Text style={styles.metaSub}>{rfi.dueLabel || 'Active Submission'}</Text>
            </View>
          </View>
        </View>

        {/* Contractor Photos Carousel Section */}
        <View style={styles.card}>
          <View style={styles.photosHeader}>
            <View style={styles.photosTitleRow}>
              <MaterialIcons name="photo-library" size={20} color="#0b1c30" />
              <Text style={styles.cardHeading}>
                Contractor Photos ({contractorPhotos.length})
              </Text>
            </View>
            {contractorPhotos.length > 0 && (
              <TouchableOpacity
                style={styles.viewAllBtn}
                onPress={() =>
                  Alert.alert(
                    'Contractor Photos',
                    `Showing ${contractorPhotos.length} uploaded contractor photo(s).`
                  )
                }
              >
                <Text style={styles.viewAllText}>View All</Text>
                <MaterialIcons name="chevron-right" size={16} color="#855300" />
              </TouchableOpacity>
            )}
          </View>

          {contractorPhotos.length === 0 ? (
            <Text style={styles.scopeText}>
              No contractor photos were attached to this RFI.
            </Text>
          ) : (
            renderPhotoCarousel(
              contractorPhotos.map((p) => ({
                clientPhotoId: p.clientPhotoId,
                url: p.url,
                title: p.caption || p.filename,
                filename: p.filename,
                chainageTag: p.chainageTag,
              }))
            )
          )}
        </View>

        {/* Engineer Inspection Photos Carousel Section */}
        {engineerPhotos.length > 0 && (
          <View style={styles.card}>
            <View style={styles.photosHeader}>
              <View style={styles.photosTitleRow}>
                <MaterialIcons name="verified" size={20} color="#009668" />
                <Text style={styles.cardHeading}>
                  Engineer Photos ({engineerPhotos.length})
                </Text>
              </View>
            </View>
            {renderPhotoCarousel(
              engineerPhotos.map((p) => ({
                clientPhotoId: p.clientPhotoId,
                url: p.url,
                title: p.label || p.filename,
                filename: p.filename,
                chainageTag: p.chainageTag,
              }))
            )}
          </View>
        )}

        {/* Verification Details Card */}
        <View style={[styles.card, { gap: 10 }]}>
          <Text style={styles.cardHeading}>Verification Details</Text>

          <View style={styles.inspectorRow}>
            <View style={styles.inspectorLeft}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{USER_PROFILE.initials}</Text>
              </View>
              <View>
                <Text style={styles.inspectorName}>{rfi.inspector || USER_PROFILE.name}</Text>
                <Text style={styles.inspectorRole}>Senior Field QA / Lead Inspector</Text>
              </View>
            </View>
            <MaterialIcons name="verified-user" size={22} color="#855300" />
          </View>

          <View style={styles.verifRow}>
            <View style={styles.verifLabelRow}>
              <MaterialIcons name="timer" size={18} color="#45464d" />
              <Text style={styles.verifLabel}>Inspection Window</Text>
            </View>
            <Text style={styles.verifValueAmber}>
              {rfi.dueLabel || 'Within 2 working days'}
            </Text>
          </View>

          <View style={styles.verifRow}>
            <View style={styles.verifLabelRow}>
              <MaterialIcons name="history" size={18} color="#45464d" />
              <Text style={styles.verifLabel}>Revision Log</Text>
            </View>
            <Text style={styles.verifValue}>Version {rfi.version ?? 1}</Text>
          </View>
        </View>

        {/* Conflict Resolution Notice (when concurrent edit or dual-engineer conflict resolved) */}
        {rfi.conflictResolution && (
          <View style={styles.lockNotice}>
            <MaterialIcons name="call-split" size={22} color="#855300" style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.lockTitle}>Conflict Rule Applied</Text>
              <Text style={styles.lockText}>{rfi.conflictResolution}</Text>
            </View>
          </View>
        )}

        {/* Lock Notice */}
        <View style={styles.lockNotice}>
          <MaterialIcons name="warning" size={22} color="#855300" style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.lockTitle}>Lock Notice</Text>
            <Text style={styles.lockText}>
              Once the inspection sequence begins, this RFI will be formally locked. {rfi.contractor}{' '}
              cannot modify or retract site survey details without an approved re-submission.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Fixed Sticky Bottom Action Container */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.drawBtn}
          onPress={() => Alert.alert('Field Note', 'Quick field note pad opened.')}
          accessibilityLabel="Add field note"
        >
          <MaterialIcons name="draw" size={22} color="#0b1c30" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.startBtn}
          onPress={() => navigation.navigate('InspectionForm', { rfiId: rfi.id })}
          activeOpacity={0.85}
        >
          <Text style={styles.startBtnText}>Start Inspection</Text>
          <MaterialIcons name="arrow-forward" size={20} color="#ffffff" />
        </TouchableOpacity>
      </View>

      {/* Full-Screen Photo Preview Modal */}
      <Modal
        visible={Boolean(previewPhoto)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewPhoto(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {previewPhoto?.title}
              </Text>
              {previewPhoto?.subtitle && (
                <Text style={styles.modalSub}>{previewPhoto.subtitle}</Text>
              )}
            </View>
            <TouchableOpacity
              onPress={() => setPreviewPhoto(null)}
              style={styles.modalCloseBtn}
              accessibilityLabel="Close photo preview"
            >
              <MaterialIcons name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>
          {previewPhoto && (
            <Image
              source={{ uri: previewPhoto.url }}
              style={styles.modalImage}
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 28, 48, 0.94)',
    paddingHorizontal: 16,
    paddingVertical: 36,
    justifyContent: 'space-between',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  modalSub: { fontSize: 12, color: '#fea619', marginTop: 2 },
  modalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalImage: { flex: 1, width: '100%', marginVertical: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    backgroundColor: '#f8f9ff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5eeff',
    gap: 12,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: '#e5eeff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTextCol: { flex: 1 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#0b1c30' },
  headerIdRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  headerIdLabel: { fontSize: 11, fontWeight: '700', color: '#45464d' },
  headerIdValue: { fontSize: 13, fontWeight: '700', color: '#000000' },
  scrollContent: { padding: spacing.md, gap: 10, paddingBottom: spacing.xl },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: spacing.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  ticketTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  ticketPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#16a34a',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  ticketPillText: { color: '#ffffff', fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  ticketId: { fontSize: 24, fontWeight: '700', color: '#0b1c30', letterSpacing: -0.3 },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  submittedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ffddb8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  submittedText: { color: '#2a1700', fontSize: 11, fontWeight: '700' },
  versionPill: {
    backgroundColor: '#d3e4fe',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  versionText: { color: '#0b1c30', fontSize: 11, fontWeight: '700' },
  corridorSub: { fontSize: 14, fontWeight: '600', color: '#45464d' },
  metricsGrid: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    backgroundColor: '#eff4ff',
    padding: 12,
    borderRadius: 10,
  },
  metricLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  metricLabel: { fontSize: 10, fontWeight: '700', color: '#45464d', letterSpacing: 0.5 },
  metricValue: { fontSize: 15, fontWeight: '700', color: '#0b1c30' },
  metricSubAmber: { fontSize: 11, fontWeight: '600', color: '#855300', marginTop: 2 },
  metricSubMuted: { fontSize: 11, fontWeight: '600', color: '#45464d', marginTop: 2 },
  scopeBox: {
    backgroundColor: '#e5eeff',
    padding: 12,
    borderRadius: 10,
  },
  scopeText: { fontSize: 15, fontWeight: '500', color: '#0b1c30', lineHeight: 22, marginTop: 2 },
  metaGrid: { flexDirection: 'row', gap: 12, paddingTop: 4 },
  metaCol: { flex: 1 },
  metaVal: { fontSize: 14, fontWeight: '600', color: '#0b1c30', marginTop: 2 },
  metaSub: { fontSize: 11, fontWeight: '600', color: '#45464d', marginTop: 1 },
  photosHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  photosTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardHeading: { fontSize: 18, fontWeight: '700', color: '#0b1c30' },
  viewAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewAllText: { fontSize: 13, fontWeight: '700', color: '#855300' },
  photosRail: { gap: 10, paddingBottom: 4 },
  photoCard: {
    width: 188,
    backgroundColor: '#eff4ff',
    borderRadius: 10,
    overflow: 'hidden',
  },
  photoThumb: {
    width: '100%',
    height: 128,
    backgroundColor: '#cbdbf5',
    overflow: 'hidden',
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  chainagePill: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  chainagePillText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
  photoInfo: { padding: 10 },
  photoTitle: { fontSize: 13, fontWeight: '700', color: '#0b1c30' },
  photoSub: { fontSize: 11, fontWeight: '600', color: '#45464d', marginTop: 2 },
  inspectorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#eff4ff',
    padding: 12,
    borderRadius: 10,
  },
  inspectorLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#131b2e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  inspectorName: { fontSize: 14, fontWeight: '600', color: '#0b1c30' },
  inspectorRole: { fontSize: 11, fontWeight: '600', color: '#45464d' },
  verifRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  verifLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  verifLabel: { fontSize: 14, fontWeight: '600', color: '#45464d' },
  verifValueAmber: { fontSize: 13, fontWeight: '600', color: '#855300' },
  verifValue: { fontSize: 13, fontWeight: '600', color: '#0b1c30' },
  lockNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#ffddb8',
    borderRadius: 10,
    padding: spacing.md,
  },
  lockTitle: { fontSize: 15, fontWeight: '700', color: '#2a1700', marginBottom: 2 },
  lockText: { fontSize: 13, fontWeight: '600', color: '#653e00', lineHeight: 19 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: spacing.md,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e5eeff',
  },
  drawBtn: {
    width: 54,
    height: 54,
    borderRadius: 10,
    backgroundColor: '#dce9ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  startBtn: {
    flex: 1,
    height: 54,
    borderRadius: 10,
    backgroundColor: '#000000',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  startBtnText: { color: '#ffffff', fontSize: 18, fontWeight: '700' },
});
