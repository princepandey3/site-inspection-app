import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { spacing } from '../theme/theme';
import { USER_PROFILE } from '../data/mockData';
import { useInspectionStore } from '../context/InspectionContext';

type Props = NativeStackScreenProps<RootStackParamList, 'RFIDetails'>;

const CONTRACTOR_PHOTOS = [
  {
    id: 'p1',
    chainage: 'CH 2+100',
    title: 'Peg Marker Alignment',
    sub: 'Levelling tolerance check',
    url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCHTPbN7hndqFkMzkylwKlJq7hJM9yKVeFKBHKhAV7J627EHEQs2GlLoN3AplTR9lTQWvPJeJMf3wRMACaCtMnI07_dyp_FZnI3ZQvOff8PvkJeZp8VRQejFOvDo2vI3VB1Jhbk1VFCswRhBfBwyUUDTb9V32XsrqLXfEStLZ2J9wVuxcTp0g4VPcZoTLxx0zzmPcsfAtI9Mb0yinoCdUl82Q98QAt3B65F0qk0RyA',
  },
  {
    id: 'p2',
    chainage: 'CH 2+250',
    title: 'Compacted Surface',
    sub: 'Density pass complete',
    url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA3xzdcsbfk_wVGUiS9Mdm3_qRfjH9l3CcWrAHU-vfiTNhzM1-JiWG2O4HU6Ih1o0ORFZmod8qUT0lDV6zjNJFRcM187sANwdY-cftePqRakAPiAImY7Xxn6vi-bzzDz9ZJmE-7ZyhDNFpWyQosaQMhoKS_y7k7hB3AQrGhAptk8Pi37HN2KeGxowwWKsbtfq_az5VuT-mJIitV0z1CSYWeMm3Z9qWRl8QOMIpUx-c',
  },
  {
    id: 'p3',
    chainage: 'CH 2+380',
    title: 'Moisture Test Point',
    sub: 'OMC testing pit logged',
    url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDRuT3Qh-DRHqi8EiPB51sIoTr9tLvGkB4KPLfIdq8Q-RgEd7gdP5tRiia1UTdaLEV38OBD2_KZ1Ywrp10rC_IiYDIWhbNv95NRksk3JFJHHbXhc5VL3_GLazNQ7MOp2W73ecFCw_aq68YtNSAmoRwb1E5YpFyMbHweP8-Fp_8kFO_l9dZ98Qu0xW-LHqu-Cz9ka6swI4no75j-aA-V1n3kbI3-qory_YLLjqrLB1c',
  },
  {
    id: 'p4',
    chainage: 'CH 2+490',
    title: 'Proof-Rolling Pass',
    sub: 'Deflection verification',
    url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDbR8-cfVgNCSRFilzUupBFwW1JwfpilDpX-t6d04teYlA60UJPwdNtJfo1Dat5_pM8ChnfcrX5MihgPd6lv_O5y0pjzLr2PqxavCCvRS6HZ8tKA37UwG6gJQdm6fgYZwOwnlO1o8ePwBH8-MYHQ1kIghvQ1Od3vSYvMfjgGcll5-IA4xzviwNPRD_xHLp_L_V6Z4B-3yWJnBmtPfSCVP5HwXKes0W7G5xDQ3vg3OU',
  },
];

export default function RFIDetailsScreen({ route, navigation }: Props) {
  const { rfiId } = route.params;
  const { rfis } = useInspectionStore();
  const rfi = rfis.find((item) => item.id === rfiId) || rfis[0];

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
              <View style={styles.submittedPill}>
                <MaterialIcons name="schedule" size={14} color="#2a1700" />
                <Text style={styles.submittedText}>{rfi.status}</Text>
              </View>
              <View style={styles.versionPill}>
                <Text style={styles.versionText}>v3</Text>
              </View>
            </View>
          </View>
          <Text style={styles.corridorSub}>
            Corridor Alignment Package A • Section 04-West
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
              <Text style={styles.metricValue}>CH 2+000 - 2+500</Text>
              <Text style={styles.metricSubAmber}>500 Linear Meters</Text>
            </View>

            <View style={styles.metricBox}>
              <View style={styles.metricLabelRow}>
                <MaterialIcons name="layers" size={16} color="#45464d" />
                <Text style={styles.metricLabel}>STRUCTURAL LAYER</Text>
              </View>
              <Text style={styles.metricValue}>Subgrade</Text>
              <Text style={styles.metricSubMuted}>Pre-base Formation</Text>
            </View>
          </View>

          {/* Description Block */}
          <View style={styles.scopeBox}>
            <View style={styles.metricLabelRow}>
              <MaterialIcons name="notes" size={18} color="#45464d" />
              <Text style={styles.metricLabel}>SCOPE STATEMENT</Text>
            </View>
            <Text style={styles.scopeText}>
              Subgrade preparation completed and ready for inspection. Field moisture adjustments
              and roller compaction passes verified by sub-contractor QC teams.
            </Text>
          </View>

          {/* Submission Metadata Grid */}
          <View style={styles.metaGrid}>
            <View style={styles.metaCol}>
              <Text style={styles.metricLabel}>CONTRACTOR</Text>
              <Text style={styles.metaVal}>ABC Contractors Ltd.</Text>
              <Text style={styles.metaSub}>License #HWY-8841</Text>
            </View>
            <View style={styles.metaCol}>
              <Text style={styles.metricLabel}>LOGGED TIMESTAMP</Text>
              <Text style={styles.metaVal}>24 Oct 2026</Text>
              <Text style={styles.metaSub}>09:30 AM (UTC+5:30)</Text>
            </View>
          </View>
        </View>

        {/* Contractor Photos Carousel Section */}
        <View style={styles.card}>
          <View style={styles.photosHeader}>
            <View style={styles.photosTitleRow}>
              <MaterialIcons name="photo-library" size={20} color="#0b1c30" />
              <Text style={styles.cardHeading}>Contractor Photos (4)</Text>
            </View>
            <TouchableOpacity
              style={styles.viewAllBtn}
              onPress={() => Alert.alert('Contractor Photos', 'Viewing all 4 geo-tagged photos.')}
            >
              <Text style={styles.viewAllText}>View All</Text>
              <MaterialIcons name="chevron-right" size={16} color="#855300" />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.photosRail}
          >
            {CONTRACTOR_PHOTOS.map((photo) => (
              <TouchableOpacity
                key={photo.id}
                style={styles.photoCard}
                activeOpacity={0.85}
                onPress={() => Alert.alert(photo.chainage, `${photo.title}\n${photo.sub}`)}
              >
                <View style={styles.photoThumb}>
                  <Image source={{ uri: photo.url }} style={styles.photoImg} resizeMode="cover" />
                  <View style={styles.chainagePill}>
                    <Text style={styles.chainagePillText}>{photo.chainage}</Text>
                  </View>
                </View>
                <View style={styles.photoInfo}>
                  <Text style={styles.photoTitle} numberOfLines={1}>
                    {photo.title}
                  </Text>
                  <Text style={styles.photoSub} numberOfLines={1}>
                    {photo.sub}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Verification Details Card */}
        <View style={[styles.card, { gap: 10 }]}>
          <Text style={styles.cardHeading}>Verification Details</Text>

          <View style={styles.inspectorRow}>
            <View style={styles.inspectorLeft}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{USER_PROFILE.initials}</Text>
              </View>
              <View>
                <Text style={styles.inspectorName}>{USER_PROFILE.name}</Text>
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
            <Text style={styles.verifValueAmber}>Today, before 05:00 PM</Text>
          </View>

          <View style={styles.verifRow}>
            <View style={styles.verifLabelRow}>
              <MaterialIcons name="history" size={18} color="#45464d" />
              <Text style={styles.verifLabel}>Revision Log</Text>
            </View>
            <Text style={styles.verifValue}>Version 3 (Post level check)</Text>
          </View>
        </View>

        {/* Lock Notice */}
        <View style={styles.lockNotice}>
          <MaterialIcons name="warning" size={22} color="#855300" style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.lockTitle}>Lock Notice</Text>
            <Text style={styles.lockText}>
              Once the inspection sequence begins, this RFI will be formally locked. ABC Contractors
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
