import { Router } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { RFI } from '../models/RFI.js';
import { Inspection, InspectionDecision } from '../models/Inspection.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth.js';
import {
  evaluateGpsProximity,
  evaluateHonestTimes,
  resolveInspectionConflict,
} from '../services/domainRules.js';
import { recordAudit } from '../services/auditService.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

interface SyncInspectionBody {
  clientInspectionId: string;
  rfiId?: string;
  rfiCode?: string;
  clientRfiVersion?: number;
  notes?: string;
  decision: InspectionDecision;
  rejectionReason?: string;
  deviceCapturedAt: string;
  gps: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    deviationReason?: string;
  };
}

/**
 * POST /api/sync/inspections
 * Duplicate-safe idempotent offline inspection sync.
 * Retrying with the same `clientInspectionId` never creates a second inspection.
 */
router.post(
  '/inspections',
  requireAuth,
  requireRole('engineer', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const body = req.body as SyncInspectionBody;
      const {
        clientInspectionId,
        rfiId,
        rfiCode,
        clientRfiVersion = 1,
        notes = '',
        decision,
        rejectionReason,
        deviceCapturedAt,
        gps,
      } = body;

      if (!clientInspectionId || !decision || !deviceCapturedAt || !gps) {
        res.status(400).json({
          error: 'clientInspectionId, decision, deviceCapturedAt, and gps are required.',
        });
        return;
      }

      if (decision === 'Rejected' && !rejectionReason?.trim()) {
        res.status(400).json({
          error: 'A mandatory rejectionReason is required when rejecting an RFI.',
        });
        return;
      }

      // 1. Idempotency check: if already synced, return existing record
      const existing = await Inspection.findOne({ clientInspectionId });
      if (existing) {
        const currentRfi = await RFI.findById(existing.rfiId);
        res.status(200).json({
          inspection: existing,
          rfi: currentRfi,
          deduplicated: true,
          conflict: {
            detected: existing.conflictDetected,
            resolution: existing.conflictResolution,
          },
        });
        return;
      }

      // 2. Locate target RFI
      const rfi =
        rfiId && mongoose.Types.ObjectId.isValid(rfiId)
          ? await RFI.findById(rfiId)
          : await RFI.findOne({ rfiCode: rfiCode || rfiId });

      if (!rfi) {
        res.status(404).json({ error: 'Target RFI not found.' });
        return;
      }

      // 3. Variant B: GPS proximity check (200 m threshold)
      const gpsCheck = evaluateGpsProximity(gps.lat, gps.lng, rfi.targetLat, rfi.targetLng, 200);
      if (gpsCheck.outOfBoundsFlag && !gps.deviationReason?.trim()) {
        res.status(400).json({
          error: `Inspection GPS is ${gpsCheck.distanceFromTargetMeters}m away (>200m limit). A deviationReason is required.`,
          distanceFromTargetMeters: gpsCheck.distanceFromTargetMeters,
        });
        return;
      }

      // 4. Honest times check
      const capturedDate = new Date(deviceCapturedAt);
      const serverReceivedAt = new Date();
      const timeAudit = evaluateHonestTimes(capturedDate, serverReceivedAt);

      // 5. Conflict detection & resolution (Variant A: Rejection always wins)
      const conflict = resolveInspectionConflict({
        currentRfiStatus: rfi.status,
        currentRfiVersion: rfi.version,
        clientRfiVersion,
        incomingDecision: decision,
      });

      const prevRfiStatus = rfi.status;

      let inspection;
      try {
        inspection = await Inspection.create({
          clientInspectionId,
          rfiId: rfi._id,
          rfiCode: rfi.rfiCode,
          inspectorId: req.user!.userId,
          inspectorName: req.user!.name,
          rfiVersionAtInspection: clientRfiVersion,
          notes,
          decision,
          rejectionReason: decision === 'Rejected' ? rejectionReason?.trim() : undefined,
          gps: {
            lat: gps.lat,
            lng: gps.lng,
            accuracyMeters: gps.accuracyMeters,
            distanceFromTargetMeters: gpsCheck.distanceFromTargetMeters,
            outOfBoundsFlag: gpsCheck.outOfBoundsFlag,
            deviationReason: gps.deviationReason,
          },
          deviceCapturedAt: capturedDate,
          serverReceivedAt,
          clockSuspiciousFlag: timeAudit.clockSuspiciousFlag,
          clockSkewMinutes: timeAudit.clockSkewMinutes,
          lateSyncFlag: timeAudit.lateSyncFlag,
          syncDelayHours: timeAudit.syncDelayHours,
          conflictDetected: conflict.conflictDetected,
          conflictResolution: conflict.resolutionMessage,
          photos: [],
        });
      } catch (createErr) {
        if ((createErr as { code?: number })?.code === 11000) {
          const dup = await Inspection.findOne({ clientInspectionId });
          if (dup) {
            const currentRfi = await RFI.findById(dup.rfiId);
            res.status(200).json({
              inspection: dup,
              rfi: currentRfi,
              deduplicated: true,
              conflict: {
                detected: dup.conflictDetected,
                resolution: dup.conflictResolution,
              },
            });
            return;
          }
        }
        throw createErr;
      }

      // 6. Apply resolved status to RFI + Variant D (3rd rejection closes permanently)
      rfi.status = conflict.finalRfiStatus;
      rfi.lockedForContractorEdit = true;
      rfi.inspectedAt = rfi.inspectedAt ?? capturedDate;
      if (conflict.resolutionCode !== 'REJECTION_PRESERVED' || !rfi.activeInspectionId) {
        rfi.decisionAt = serverReceivedAt;
        rfi.activeInspectionId = inspection._id as mongoose.Types.ObjectId;
      }
      if (conflict.finalRfiStatus === 'Rejected' && rfi.resubmissionCount >= 2) {
        rfi.closedPermanently = true;
      }
      await rfi.save();

      // 7. Immutable Audit Trail entries
      await recordAudit({
        entityType: 'Inspection',
        entityId: String(inspection._id),
        rfiId: rfi._id as mongoose.Types.ObjectId,
        rfiCode: rfi.rfiCode,
        actorId: req.user!.userId,
        actorName: req.user!.name,
        actorRole: req.user!.role,
        action: 'INSPECTION_SYNCED',
        field: 'status',
        oldValue: prevRfiStatus,
        newValue: rfi.status,
        metadata: {
          clientInspectionId,
          incomingDecision: decision,
          deviceCapturedAt: capturedDate.toISOString(),
          serverReceivedAt: serverReceivedAt.toISOString(),
          clockSuspiciousFlag: timeAudit.clockSuspiciousFlag,
          lateSyncFlag: timeAudit.lateSyncFlag,
          gpsOutOfBoundsFlag: gpsCheck.outOfBoundsFlag,
          distanceFromTargetMeters: gpsCheck.distanceFromTargetMeters,
        },
      });

      if (conflict.conflictDetected) {
        await recordAudit({
          entityType: 'RFI',
          entityId: String(rfi._id),
          rfiId: rfi._id as mongoose.Types.ObjectId,
          rfiCode: rfi.rfiCode,
          actorId: req.user!.userId,
          actorName: req.user!.name,
          actorRole: req.user!.role,
          action: 'CONFLICT_RESOLVED',
          field: 'status',
          oldValue: prevRfiStatus,
          newValue: rfi.status,
          metadata: {
            resolutionCode: conflict.resolutionCode,
            resolutionMessage: conflict.resolutionMessage,
            clientRfiVersion,
            serverRfiVersion: rfi.version,
          },
        });
      }

      res.status(201).json({
        inspection,
        rfi,
        deduplicated: false,
        conflict: {
          detected: conflict.conflictDetected,
          code: conflict.resolutionCode,
          resolution: conflict.resolutionMessage,
        },
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  }
);

/**
 * POST /api/sync/inspections/:inspectionId/photos
 * Duplicate-safe idempotent photo upload keyed by `clientPhotoId`.
 * Retrying mid-transfer or after restart never creates duplicate photos.
 */
router.post(
  '/inspections/:inspectionId/photos',
  requireAuth,
  requireRole('engineer', 'admin'),
  upload.single('photo'),
  async (req: AuthRequest, res) => {
    try {
      const param = String(req.params.inspectionId);
      const inspection = mongoose.Types.ObjectId.isValid(param)
        ? await Inspection.findById(param)
        : await Inspection.findOne({ clientInspectionId: param });

      if (!inspection) {
        res.status(404).json({ error: 'Inspection not found.' });
        return;
      }

      const clientPhotoId = req.body?.clientPhotoId as string | undefined;
      if (!clientPhotoId) {
        res.status(400).json({ error: 'clientPhotoId is required for duplicate-safe upload.' });
        return;
      }

      const existingPhoto = inspection.photos.find((p) => p.clientPhotoId === clientPhotoId);
      if (existingPhoto) {
        res.status(200).json({
          photo: existingPhoto,
          totalPhotos: inspection.photos.length,
          deduplicated: true,
        });
        return;
      }

      let storedUrl = (req.body?.url as string) || '';
      if ((!req.file && (!storedUrl || storedUrl.startsWith('/uploads/')))) {
        const priorInspections = await Inspection.find({ rfiId: inspection.rfiId }).select('photos');
        for (const prior of priorInspections) {
          const priorMatch = prior.photos.find(
            (p) =>
              p.clientPhotoId === clientPhotoId &&
              p.url &&
              (p.url.includes('/api/media/') || p.url.startsWith('http'))
          );
          if (priorMatch) {
            storedUrl = priorMatch.url;
            break;
          }
        }
      }
      if (!storedUrl && !req.file) {
        storedUrl = `/uploads/${clientPhotoId}.jpg`;
      }

      let createdAssetId: mongoose.Types.ObjectId | null = null;
      if (req.file) {
        const asset = await MediaAsset.create({
          filename: req.file.originalname || 'site_photo.jpg',
          contentType: req.file.mimetype || 'image/jpeg',
          sizeBytes: req.file.size,
          data: req.file.buffer,
        });
        createdAssetId = asset._id as mongoose.Types.ObjectId;
        storedUrl = `/api/media/${String(asset._id)}`;
      }

      const newPhoto = {
        clientPhotoId,
        filename: req.file?.originalname || (req.body?.filename as string) || 'site_photo.jpg',
        url: storedUrl,
        chainageTag: req.body?.chainageTag as string | undefined,
        label: req.body?.label as string | undefined,
        sizeBytes: req.file?.size,
        capturedAt: req.body?.capturedAt ? new Date(String(req.body.capturedAt)) : new Date(),
        uploadedAt: new Date(),
      };

      const updatedInspection = await Inspection.findOneAndUpdate(
        {
          _id: inspection._id,
          'photos.clientPhotoId': { $ne: clientPhotoId },
        },
        {
          $push: { photos: newPhoto },
        },
        { new: true }
      );

      if (!updatedInspection) {
        if (createdAssetId) {
          await MediaAsset.deleteOne({ _id: createdAssetId }).catch(() => {});
        }
        const latest = await Inspection.findById(inspection._id);
        const dup = latest?.photos.find((p) => p.clientPhotoId === clientPhotoId) ?? newPhoto;
        res.status(200).json({
          photo: dup,
          totalPhotos: latest?.photos.length ?? inspection.photos.length,
          deduplicated: true,
        });
        return;
      }

      await recordAudit({
        entityType: 'Photo',
        entityId: clientPhotoId,
        rfiId: inspection.rfiId,
        rfiCode: inspection.rfiCode,
        actorId: req.user!.userId,
        actorName: req.user!.name,
        actorRole: req.user!.role,
        action: 'INSPECTION_PHOTO_SYNCED',
        newValue: {
          clientPhotoId,
          filename: newPhoto.filename,
          chainageTag: newPhoto.chainageTag,
        },
      });

      res.status(201).json({
        photo: newPhoto,
        totalPhotos: updatedInspection.photos.length,
        deduplicated: false,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  }
);

router.get('/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const recentInspections = await Inspection.find()
      .sort({ serverReceivedAt: -1 })
      .limit(10);
    const totalSynced = await Inspection.countDocuments();
    const flaggedTime = await Inspection.countDocuments({
      $or: [{ clockSuspiciousFlag: true }, { lateSyncFlag: true }],
    });
    const conflicts = await Inspection.countDocuments({ conflictDetected: true });

    res.json({
      totalSynced,
      flaggedTime,
      conflicts,
      recentInspections,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
