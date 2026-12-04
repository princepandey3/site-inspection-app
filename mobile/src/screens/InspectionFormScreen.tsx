import React, { useEffect, useRef, useState } from 'react';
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
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';
import { RootStackParamList } from '../navigation/types';
import { colors, radius, spacing } from '../theme/theme';
import { useInspectionStore } from '../context/InspectionContext';
import {
  compressAndSavePhotoToDisk,
  loadInspectionDraft,
  localPhotoExists,
  OfflinePhotoRecord,
  saveInspectionDraft,
} from '../services/offlineStore';
import { fetchMobileRFIDetail } from '../services/api';
import type { EngineerPhotoItem } from '../data/mockData';

type Props = NativeStackScreenProps<RootStackParamList, 'InspectionForm'>;

const DEFAULT_PHOTOS: OfflinePhotoRecord[] = [];

function mapRemoteEngineerPhotos(
  remotePhotos: EngineerPhotoItem[],
  fallbackChainage?: string
): OfflinePhotoRecord[] {
  return remotePhotos
    .filter((rp) => Boolean(rp.url))
    .map((rp) => ({
      clientPhotoId: rp.clientPhotoId,
      localUri: rp.url,
      filename: rp.filename,
      chainageTag: rp.chainageTag || fallbackChainage || '',
      timeLabel: rp.uploadedAt
        ? new Date(rp.uploadedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : 'Synced',
      label: rp.label || 'Site Capture',
    }));
}

export default function InspectionFormScreen({ route, navigation }: Props) {
  const { rfiId } = route.params;
  const { rfis, storageInfo, isOnline } = useInspectionStore();
  const rfi = rfis.find((item) => item.id === rfiId);

  const [photos, setPhotos] = useState<OfflinePhotoRecord[]>(DEFAULT_PHOTOS);
  const [notes, setNotes] = useState(
    'Subgrade surface inspected across chainage 2+000 to 2+500. Roller passes verified; moisture content within allowable 2% OMC tolerance. Ready for dry density test.'
  );
  const [gps, setGps] = useState<{ lat: number; lng: number; accuracyMeters: number }>({
    lat: rfi?.targetLat ?? 28.6139,
    lng: rfi?.targetLng ?? 77.209,
    accuracyMeters: 2.4,
  });
  const [gpsUpdating, setGpsUpdating] = useState(false);
  const [deviceNow, setDeviceNow] = useState<Date>(() => new Date());
  const [gpsTimestamp, setGpsTimestamp] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{
    uri: string;
    title: string;
    subtitle?: string;
  } | null>(null);
  const notesInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setDeviceNow(new Date());
    }, 1000);
    return () => {
      clearInterval(timer);
      Speech.stop();
    };
  }, []);

  const handleToggleSpeak = async () => {
    try {
      const speaking = await Speech.isSpeakingAsync();
      if (speaking || isSpeaking) {
        await Speech.stop();
        setIsSpeaking(false);
        return;
      }
      const textToRead =
        notes.trim() || `Inspection ${rfiId}. Layer ${rfi?.layer ?? 'Subgrade'}.`;
      setIsSpeaking(true);
      Speech.speak(textToRead, {
        language: 'en-US',
        rate: 0.95,
        onDone: () => setIsSpeaking(false),
        onStopped: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    } catch {
      setIsSpeaking(false);
    }
  };

  const handleVoiceDictateFocus = () => {
    notesInputRef.current?.focus();
    Alert.alert(
      'Voice Dictation Ready',
      'Tap the microphone icon on your phone keyboard to dictate inspection notes hands-free.'
    );
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const [draft, remoteDetail] = await Promise.all([
        loadInspectionDraft(rfiId),
        isOnline ? fetchMobileRFIDetail(rfiId).catch(() => null) : Promise.resolve(null),
      ]);
      if (!active) return;

      const remotePhotos = remoteDetail?.engineerPhotos ?? [];
      const remoteById = new Map(remotePhotos.map((p) => [p.clientPhotoId, p]));

      if (draft) {
        if (draft.notes) setNotes(draft.notes);
        if (draft.gps) setGps(draft.gps);

        if (draft.photos.length > 0) {
          const recovered: OfflinePhotoRecord[] = [];
          for (const p of draft.photos) {
            if (localPhotoExists(p.localUri)) {
              recovered.push(p);
            } else {
              const match = remoteById.get(p.clientPhotoId);
              if (match?.url) {
                recovered.push({ ...p, localUri: match.url });
              }
            }
          }
          if (recovered.length > 0) {
            setPhotos(recovered);
          } else if (remotePhotos.length > 0) {
            setPhotos(mapRemoteEngineerPhotos(remotePhotos, rfi?.chainage));
          }
        } else if (remotePhotos.length > 0) {
          setPhotos(mapRemoteEngineerPhotos(remotePhotos, rfi?.chainage));
        }
      } else if (remoteDetail) {
        if (remoteDetail.inspectionNotes) setNotes(remoteDetail.inspectionNotes);
        if (remotePhotos.length > 0) {
          setPhotos(mapRemoteEngineerPhotos(remotePhotos, rfi?.chainage));
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [rfiId, isOnline, rfi?.chainage]);

  const persistDraft = async (
    nextNotes = notes,
    nextPhotos = photos,
    nextGps = gps
  ) => {
    await saveInspectionDraft({
      rfiId,
      notes: nextNotes,
      photos: nextPhotos,
      gps: nextGps,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDeletePhoto = (id: string) => {
    const updated = photos.filter((p) => p.clientPhotoId !== id);
    setPhotos(updated);
    persistDraft(notes, updated, gps);
  };

  const savePickedAsset = async (assetUri: string, defaultLabel: string) => {
    if (storageInfo.lowStorageWarning) {
      Alert.alert(
        'Low Storage Warning',
        `Only ${storageInfo.availableGb.toFixed(2)} GB free on device. Photos are compressed before saving.`
      );
    }
    const clientPhotoId = `${rfiId}-photo-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const saved = await compressAndSavePhotoToDisk(assetUri, clientPhotoId);
    const nextIdx = photos.length + 1;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newPhoto: OfflinePhotoRecord = {
      clientPhotoId,
      localUri: saved.localUri,
      filename: `${clientPhotoId}.jpg`,
      chainageTag: rfi?.chainage ? `${rfi.chainage} (#${nextIdx})` : `CH 2+${450 + nextIdx * 10}`,
      timeLabel: nowTime,
      label: defaultLabel,
      sizeBytes: saved.sizeBytes,
    };
    const updated = [...photos, newPhoto];
    setPhotos(updated);
    await persistDraft(notes, updated, gps);
  };

  const handleCapturePhoto = async () => {
    if (photos.length >= 10) {
      Alert.alert('Limit Reached', 'Maximum 10 site photos per inspection.');
      return;
    }
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera Permission Required', 'Allow camera access to take site photos.');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.75,
      });
      if (!res.canceled && res.assets[0]) {
        await savePickedAsset(res.assets[0].uri, 'Site Capture');
      }
    } catch {
      Alert.alert('Camera Unavailable', 'Could not open device camera. Try Add From Drive.');
    }
  };

  const handlePickFromLibrary = async () => {
    if (photos.length >= 10) {
      Alert.alert('Limit Reached', 'Maximum 10 site photos per inspection.');
      return;
    }
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Storage Permission Required', 'Allow photo library access to attach photos.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.75,
      });
      if (!res.canceled && res.assets[0]) {
        await savePickedAsset(res.assets[0].uri, 'Surface Check');
      }
    } catch {
      Alert.alert('Gallery Error', 'Unable to open photo library.');
    }
  };

  const handleRecalibrateGPS = async () => {
    setGpsUpdating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Location Permission Required', 'Enable GPS permissions to verify site coordinates.');
        setGpsUpdating(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const updatedGps = {
        lat: Number(loc.coords.latitude.toFixed(6)),
        lng: Number(loc.coords.longitude.toFixed(6)),
        accuracyMeters: Number((loc.coords.accuracy ?? 3.0).toFixed(1)),
      };
      setGps(updatedGps);
      setGpsTimestamp(loc.timestamp || Date.now());
      await persistDraft(notes, photos, updatedGps);
      Alert.alert('GPS Updated', `Locked at ${updatedGps.lat}, ${updatedGps.lng} (±${updatedGps.accuracyMeters} m).`);
    } catch {
      Alert.alert('GPS Unavailable', 'Using cached corridor GPS fix while offline.');
    } finally {
      setGpsUpdating(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialIcons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTextBox}>
          <Text style={styles.headerTitle}>Site Inspection</Text>
          <View style={styles.rfiRow}>
            <Text style={styles.rfiLabel}>RFI ID:</Text>
            <Text style={styles.rfiValue}>{rfiId}</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Section 1: Inspection Target */}
        <View style={styles.card}>
          <View style={styles.cardHeaderDivider}>
            <View style={styles.cardHeaderLeft}>
              <MaterialIcons name="assignment" size={20} color="#000000" />
              <Text style={styles.cardTitle}>Inspection Target</Text>
            </View>
            <View style={styles.verifiedBadge}>
              <MaterialIcons name="confirmation-number" size={13} color="#6ffbbe" />
              <Text style={styles.verifiedBadgeText}>TICKET VERIFIED</Text>
            </View>
          </View>

          <View style={styles.targetGrid}>
            <View style={styles.targetBox}>
              <Text style={styles.targetLabel}>PROJECT PACKAGE</Text>
              <Text style={styles.targetValue}>{rfi?.section ?? 'Highway Pkg A'}</Text>
            </View>
            <View style={styles.targetBox}>
              <Text style={styles.targetLabel}>LAYER SPEC</Text>
              <Text style={styles.targetValue}>{rfi?.layer ?? 'Subgrade (Layer 01)'}</Text>
            </View>
          </View>

          <View style={styles.chainageBanner}>
            <View>
              <Text style={styles.chainageBannerLabel}>TARGET CHAINAGE INTERVAL</Text>
              <Text style={styles.chainageBannerValue}>
                {rfi?.chainage ?? 'STA 2+000 — STA 2+500'}
              </Text>
            </View>
            <View style={styles.spanBox}>
              <Text style={styles.spanValue}>500.00 M</Text>
              <Text style={styles.spanLabel}>Total Span</Text>
            </View>
          </View>
        </View>

        {/* Section 2: Site Photos */}
        <View style={styles.card}>
          <View style={styles.cardHeaderBetween}>
            <View style={styles.cardHeaderLeft}>
              <MaterialIcons name="photo-camera" size={20} color={colors.primary} />
              <Text style={styles.cardTitle}>Site Photos</Text>
            </View>
            <View style={styles.photoCountBadge}>
              <Text style={styles.photoCountText}>{photos.length}/10 Photos</Text>
            </View>
          </View>

          <View style={styles.compressionRow}>
            <MaterialIcons name="data-saver-on" size={16} color={colors.primary} />
            <Text style={styles.compressionText}>
              High-res photos auto-compressed (JPEG 85%) &amp; stored in local sandboxed storage
            </Text>
          </View>

          <View style={styles.photoActionsRow}>
            <TouchableOpacity style={styles.captureBtn} onPress={handleCapturePhoto}>
              <MaterialIcons name="camera-alt" size={22} color={colors.white} />
              <Text style={styles.captureBtnText}>Capture Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.driveBtn} onPress={handlePickFromLibrary}>
              <MaterialIcons name="add-photo-alternate" size={22} color={colors.textPrimary} />
              <Text style={styles.driveBtnText}>Add From Drive</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.photosGrid}>
            {Array.from({ length: Math.ceil((photos.length + 1) / 2) }).map((_, rowIdx) => {
              const items: Array<OfflinePhotoRecord | { clientPhotoId: '__add__' }> = [
                ...photos,
                { clientPhotoId: '__add__' as const },
              ].slice(rowIdx * 2, rowIdx * 2 + 2);
              return (
                <View key={rowIdx} style={styles.photosRow}>
                  {items.map((item, idx) => {
                    if (item.clientPhotoId === '__add__') {
                      return (
                        <TouchableOpacity
                          key="__add__"
                          style={styles.addSlotCard}
                          onPress={handleCapturePhoto}
                        >
                          <View style={styles.addSlotIcon}>
                            <MaterialIcons name="add" size={26} color="#000000" />
                          </View>
                          <Text style={styles.addSlotTitle}>Tap to Add</Text>
                          <Text style={styles.addSlotSub}>{10 - photos.length} slots open</Text>
                        </TouchableOpacity>
                      );
                    }
                    const photo = item as OfflinePhotoRecord;
                    return (
                      <TouchableOpacity
                        key={`${photo.clientPhotoId}-${idx}`}
                        style={styles.photoThumbCard}
                        activeOpacity={0.85}
                        onPress={() =>
                          setPreviewPhoto({
                            uri: photo.localUri,
                            title: photo.label,
                            subtitle: photo.chainageTag,
                          })
                        }
                      >
                        <Image
                          source={{ uri: photo.localUri }}
                          style={styles.photoPlaceholder}
                          resizeMode="cover"
                        />
                        <TouchableOpacity
                          style={styles.deleteBtn}
                          onPress={() => handleDeletePhoto(photo.clientPhotoId)}
                        >
                          <MaterialIcons name="delete" size={16} color={colors.white} />
                        </TouchableOpacity>
                        <View style={styles.photoOverlay}>
                          <View style={styles.photoChainagePill}>
                            <Text style={styles.photoChainageText}>{photo.chainageTag}</Text>
                          </View>
                          <View style={styles.photoMetaRow}>
                            <Text style={styles.photoMetaText}>{photo.timeLabel}</Text>
                            <Text style={styles.photoMetaText}>{photo.label}</Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                  {items.length === 1 && <View style={{ flex: 1 }} />}
                </View>
              );
            })}
          </View>
        </View>

        {/* Section 3: GPS Verification */}
        <View style={styles.card}>
          <View style={styles.cardHeaderBetween}>
            <View style={styles.cardHeaderLeft}>
              <MaterialIcons name="my-location" size={20} color={colors.primary} />
              <Text style={styles.cardTitle}>GPS Verification</Text>
            </View>
          </View>

          <View style={styles.corridorMapBox}>
            <View style={styles.corridorMapHeader}>
              <View style={styles.cardHeaderLeft}>
                <MaterialIcons name="navigation" size={16} color="#fea619" />
                <Text style={styles.corridorMapTitle}>Highway Corridor Vector</Text>
              </View>
              <View style={styles.accuracyBadge}>
                <Text style={styles.accuracyBadgeText}>High Accuracy</Text>
              </View>
            </View>

            <View style={styles.corridorVectorInner}>
              <View style={styles.vectorBoundsRow}>
                <Text style={styles.vectorBoundText}>STA 2+000 (North Bound)</Text>
                <Text style={styles.vectorBoundText}>STA 2+500 (South Bound)</Text>
              </View>

              <View style={styles.vectorLineTrack}>
                <View style={styles.vectorLine}>
                  <View style={styles.vectorDot} />
                  <View style={styles.vectorDot} />
                  <View style={styles.vectorDot} />
                </View>
                <View style={styles.vectorPinWrap}>
                  <View style={styles.vectorPinCircle}>
                    <MaterialIcons name="location-on" size={14} color="#000000" />
                  </View>
                  <View style={styles.vectorPinLabel}>
                    <Text style={styles.vectorPinText}>CH 2+240</Text>
                  </View>
                </View>
              </View>

              <View style={styles.vectorBoundsRow}>
                <Text style={styles.vectorKmText}>Boundary A: Km 184.2</Text>
                <Text style={styles.vectorKmText}>Boundary B: Km 184.7</Text>
              </View>
            </View>
          </View>

          <View style={styles.coordsGrid}>
            <View style={styles.coordBox}>
              <Text style={styles.coordLabel}>LATITUDE</Text>
              <Text style={styles.coordValue}>{gps.lat.toFixed(4)}° N</Text>
            </View>
            <View style={styles.coordBox}>
              <Text style={styles.coordLabel}>LONGITUDE</Text>
              <Text style={styles.coordValue}>{gps.lng.toFixed(4)}° E</Text>
            </View>
            <View style={styles.coordBox}>
              <Text style={styles.coordLabel}>ACCURACY</Text>
              <Text style={[styles.coordValue, { color: colors.tertiaryDark }]}>
                ± {gps.accuracyMeters} m
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.recalibrateBtn}
            onPress={handleRecalibrateGPS}
            disabled={gpsUpdating}
          >
            <MaterialIcons name="satellite-alt" size={18} color={colors.white} />
            <Text style={styles.recalibrateText}>
              {gpsUpdating ? 'Acquiring GPS Lock...' : 'Recalibrate & Update GPS'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Section 4: Inspection Notes */}
        <View style={styles.card}>
          <View style={styles.cardHeaderBetween}>
            <View style={styles.cardHeaderLeft}>
              <MaterialIcons name="edit-note" size={20} color={colors.primary} />
              <Text style={styles.cardTitle}>Inspection Notes</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                style={[styles.speechBtn, isSpeaking && { backgroundColor: '#dcfce7' }]}
                onPress={handleToggleSpeak}
              >
                <MaterialIcons
                  name={isSpeaking ? 'stop-circle' : 'volume-up'}
                  size={16}
                  color={isSpeaking ? '#15803d' : colors.primary}
                />
                <Text style={[styles.speechText, isSpeaking && { color: '#15803d' }]}>
                  {isSpeaking ? 'Stop' : 'Read'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.speechBtn} onPress={handleVoiceDictateFocus}>
                <MaterialIcons name="mic" size={16} color={colors.primary} />
                <Text style={styles.speechText}>Dictate</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TextInput
            ref={notesInputRef}
            style={styles.notesInput}
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={500}
            placeholder="Enter your site inspection observations..."
          />
          <View style={styles.notesFooter}>
            <Text style={styles.notesHint}>Tap to append chainage details</Text>
            <Text style={styles.notesCounter}>{notes.length} / 500</Text>
          </View>
        </View>

        {/* Section 5: Audit & Time Record */}
        <View style={styles.card}>
          <View style={styles.cardHeaderDivider}>
            <View style={styles.cardHeaderLeft}>
              <MaterialIcons name="schedule" size={20} color="#000000" />
              <Text style={styles.cardTitle}>Audit &amp; Time Record</Text>
            </View>
          </View>

          <View style={styles.auditRow}>
            <View style={styles.cardHeaderLeft}>
              <MaterialIcons name="smartphone" size={18} color={colors.textSecondary} />
              <Text style={styles.auditLabel}>Device Clock</Text>
            </View>
            <Text style={styles.auditValue}>
              {`${deviceNow.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}, ${deviceNow.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}`}
            </Text>
          </View>

          <View style={styles.auditRow}>
            <View style={styles.cardHeaderLeft}>
              <MaterialIcons name="public" size={18} color={colors.textSecondary} />
              <Text style={styles.auditLabel}>GPS Satellite Clock</Text>
            </View>
            <Text style={styles.auditValue}>
              {gpsTimestamp
                ? new Date(gpsTimestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    timeZoneName: 'short',
                  })
                : deviceNow.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    timeZoneName: 'short',
                  })}
            </Text>
          </View>
        </View>

        <View style={styles.autoSaveRow}>
          <MaterialIcons name="offline-pin" size={16} color={colors.tertiaryDark} />
          <Text style={styles.autoSaveText}>Auto-saved to Local Storage</Text>
        </View>
      </ScrollView>

      {/* Sticky Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.draftBtn}
          onPress={async () => {
            await persistDraft();
            Alert.alert('Draft Saved', 'Inspection draft and compressed photos saved to device disk.');
          }}
        >
          <MaterialIcons name="save" size={18} color={colors.textPrimary} />
          <Text style={styles.draftBtnText}>Save Draft</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.continueBtn}
          onPress={async () => {
            await persistDraft();
            navigation.navigate('InspectionDecision', { rfiId, notes, photos, gps });
          }}
        >
          <MaterialIcons name="arrow-forward" size={18} color={colors.white} />
          <Text style={styles.continueBtnText}>Continue to Decision</Text>
        </TouchableOpacity>
      </View>

      {/* Full-Screen Photo Preview Modal */}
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
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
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
              accessibilityLabel="Close photo preview"
            >
              <MaterialIcons name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>
          {previewPhoto && (
            <Image
              source={{ uri: previewPhoto.uri }}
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
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    backgroundColor: '#f8f9ff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5eeff',
    gap: spacing.sm,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: '#e5eeff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTextBox: { flex: 1 },
  headerTitle: { fontSize: 19, fontWeight: '700', color: colors.textPrimary },
  rfiRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  rfiLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  rfiValue: { fontSize: 13, fontWeight: '700', color: colors.primary },
  scrollContent: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  cachedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#6ffbbe' },
  card: {
    backgroundColor: colors.white,
    borderRadius: 10,
    padding: spacing.md,
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  cardHeaderBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHeaderDivider: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#dce9ff',
  },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#002113',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  verifiedBadgeText: { color: '#6ffbbe', fontSize: 10, fontWeight: '700' },
  targetGrid: { flexDirection: 'row', gap: spacing.sm },
  targetBox: {
    flex: 1,
    backgroundColor: colors.surfaceLow,
    padding: 10,
    borderRadius: radius.sm,
  },
  targetLabel: { fontSize: 10, fontWeight: '700', color: colors.textMuted },
  targetValue: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginTop: 4 },
  chainageBanner: {
    backgroundColor: '#000000',
    borderRadius: radius.sm,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chainageBannerLabel: { fontSize: 10, fontWeight: '700', color: '#bec6e0' },
  chainageBannerValue: { fontSize: 15, fontWeight: '700', color: colors.white, marginTop: 2 },
  spanBox: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    alignItems: 'flex-end',
  },
  spanValue: { fontSize: 12, fontWeight: '700', color: '#6ffbbe' },
  spanLabel: { fontSize: 10, color: '#cbd5e1' },
  photoCountBadge: {
    backgroundColor: colors.surfaceLow,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  photoCountText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  compressionRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  compressionText: { fontSize: 11, color: colors.textSecondary, flex: 1 },
  photoActionsRow: { flexDirection: 'row', gap: spacing.sm },
  captureBtn: {
    flex: 1,
    height: 52,
    backgroundColor: '#000000',
    borderRadius: radius.sm,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  captureBtnText: { color: colors.white, fontSize: 13, fontWeight: '700' },
  driveBtn: {
    flex: 1,
    height: 52,
    backgroundColor: '#dce9ff',
    borderRadius: radius.sm,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  driveBtnText: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  photosGrid: { gap: spacing.sm },
  photosRow: { flexDirection: 'row', gap: spacing.sm },
  photoThumbCard: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: radius.sm,
    backgroundColor: '#1e293b',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  photoPlaceholder: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  deleteBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.error,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  photoOverlay: {
    backgroundColor: 'rgba(15,23,42,0.82)',
    padding: 8,
  },
  photoChainagePill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  photoChainageText: { color: '#6ffbbe', fontSize: 10, fontWeight: '700' },
  photoMetaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  photoMetaText: { color: colors.white, fontSize: 10, fontWeight: '600' },
  addSlotCard: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceLow,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    padding: 8,
  },
  addSlotIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#d3e4fe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addSlotTitle: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  addSlotSub: { fontSize: 11, color: colors.textMuted },
  gpsCapturedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#002113',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  gpsCapturedText: { color: '#6ffbbe', fontSize: 10, fontWeight: '700' },
  corridorMapBox: {
    backgroundColor: '#213145',
    borderRadius: radius.sm,
    padding: 10,
    gap: 8,
  },
  corridorMapHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  corridorMapTitle: { color: '#fea619', fontSize: 12, fontWeight: '700' },
  accuracyBadge: {
    backgroundColor: '#002113',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  accuracyBadgeText: { color: '#6ffbbe', fontSize: 10, fontWeight: '700' },
  corridorVectorInner: {
    backgroundColor: '#131b2e',
    borderRadius: 6,
    padding: 10,
    gap: 12,
  },
  vectorBoundsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  vectorBoundText: { color: '#94a3b8', fontSize: 10, fontWeight: '600' },
  vectorKmText: { color: '#7c839b', fontSize: 10, fontWeight: '600' },
  vectorLineTrack: {
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  vectorLine: {
    width: '100%',
    height: 6,
    backgroundColor: '#213145',
    borderRadius: 3,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  vectorDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  vectorPinWrap: {
    position: 'absolute',
    left: '42%',
    alignItems: 'center',
  },
  vectorPinCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#6ffbbe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  vectorPinLabel: {
    backgroundColor: '#000000',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
    marginTop: 2,
  },
  vectorPinText: { color: '#6ffbbe', fontSize: 9, fontWeight: '700' },
  coordsGrid: { flexDirection: 'row', gap: 8 },
  coordBox: {
    flex: 1,
    backgroundColor: colors.surfaceLow,
    padding: 8,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  coordLabel: { fontSize: 10, fontWeight: '700', color: colors.textMuted },
  coordValue: { fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 4 },
  recalibrateBtn: {
    height: 46,
    backgroundColor: '#009668',
    borderRadius: radius.sm,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  recalibrateText: { fontSize: 13, fontWeight: '700', color: colors.white },
  speechBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceLow,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  speechText: { fontSize: 11, fontWeight: '700', color: colors.primary },
  notesInput: {
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.sm,
    padding: 12,
    minHeight: 100,
    textAlignVertical: 'top',
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  notesFooter: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  notesHint: { fontSize: 11, color: colors.textMuted },
  notesCounter: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  hardwareText: { fontSize: 11, fontWeight: '700', color: '#002113' },
  auditRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surfaceLow,
    padding: 10,
    borderRadius: 6,
  },
  auditLabel: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  auditValue: { fontSize: 12, fontWeight: '700', color: colors.textPrimary },
  autoSaveRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  autoSaveText: { fontSize: 12, fontWeight: '600', color: colors.tertiaryDark },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  draftBtn: {
    flex: 1,
    height: 48,
    backgroundColor: '#dce9ff',
    borderRadius: radius.sm,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  draftBtnText: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  continueBtn: {
    flex: 1.5,
    height: 48,
    backgroundColor: '#000000',
    borderRadius: radius.sm,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  continueBtnText: { fontSize: 13, fontWeight: '700', color: colors.white },
});
