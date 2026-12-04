import { Router } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { RFI, IRFI } from '../models/RFI.js';
import { Inspection } from '../models/Inspection.js';
import { AuditLog } from '../models/AuditLog.js';
import { Holiday } from '../models/Holiday.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { User } from '../models/User.js';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth.js';
import {
  calculateSectionLength,
  calculateWorkingDayDeadline,
  canResubmitRfi,
  isRFIOverdue,
} from '../services/domainRules.js';
import { recordAudit } from '../services/auditService.js';
import { sendExpoPushNotification } from '../services/pushService.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

async function findRfiByIdOrCode(idOrCode: string): Promise<IRFI | null> {
  if (mongoose.Types.ObjectId.isValid(idOrCode)) {
    const byId = await RFI.findById(idOrCode);
    if (byId) return byId;
  }
  return RFI.findOne({ rfiCode: idOrCode });
}

function serializeRfi(rfi: IRFI) {
  const overdue = isRFIOverdue(rfi.status, rfi.submittedAt, rfi.deadlineAt);
  return {
    ...rfi.toObject(),
    id: rfi.rfiCode,
    mongoId: String(rfi._id),
    isOverdue: overdue,
    effectiveStatus: overdue ? 'Overdue' : rfi.status,
  };
}

// List RFIs with filters & overdue evaluation
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { status, packageName, layer, search, assignedToMe } = req.query as Record<
      string,
      string | undefined
    >;

    const query: Record<string, unknown> = {};
    if (packageName && packageName !== 'all') query.packageName = packageName;
    if (layer && layer !== 'all') query.layer = new RegExp(layer, 'i');
    if (assignedToMe === 'true' && req.user?.role === 'engineer') {
      query.assignedEngineerId = req.user.userId;
    }
    if (search) {
      query.$or = [
        { rfiCode: new RegExp(search, 'i') },
        { packageName: new RegExp(search, 'i') },
        { layer: new RegExp(search, 'i') },
      ];
    }

    const list = await RFI.find(query).sort({ updatedAt: -1 });
    let serialized = list.map(serializeRfi);

    if (status && status !== 'all') {
      if (status === 'Overdue') {
        serialized = serialized.filter((r) => r.isOverdue);
      } else {
        serialized = serialized.filter((r) => r.status === status);
      }
    }

    res.json({ rfis: serialized, total: serialized.length });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Get RFI Details + Inspections + Audit Trail
router.get('/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rfi = await findRfiByIdOrCode(String(req.params.id));
    if (!rfi) {
      res.status(404).json({ error: 'RFI not found.' });
      return;
    }

    const rawInspections = await Inspection.find({ rfiId: rfi._id }).sort({ serverReceivedAt: -1 });
    const validPhotoUrlById = new Map<string, string>();
    for (const insp of rawInspections) {
      for (const p of insp.photos) {
        if (p.clientPhotoId && p.url && (p.url.includes('/api/media/') || p.url.startsWith('http'))) {
          const normalized = p.url.includes('/api/media/')
            ? `/api/media/${p.url.split('/api/media/')[1]}`
            : p.url;
          if (!validPhotoUrlById.has(p.clientPhotoId) || normalized.startsWith('/api/media/')) {
            validPhotoUrlById.set(p.clientPhotoId, normalized);
          }
        }
      }
    }

    const repairInspection = (insp: (typeof rawInspections)[number]) => {
      const obj = insp.toObject();
      const seen = new Set<string>();
      obj.photos = (obj.photos || [])
        .filter((p) => {
          if (!p.clientPhotoId || seen.has(p.clientPhotoId)) return false;
          seen.add(p.clientPhotoId);
          return true;
        })
        .map((p) => {
          const betterUrl = validPhotoUrlById.get(p.clientPhotoId);
          if (betterUrl && (!p.url || p.url.startsWith('/uploads/') || p.url.startsWith('http'))) {
            return { ...p, url: betterUrl };
          }
          return p;
        });
      return obj;
    };

    const inspections = rawInspections.map(repairInspection);
    const latestInspection =
      (rfi.activeInspectionId &&
        inspections.find((i) => String(i._id) === String(rfi.activeInspectionId))) ||
      inspections[0] ||
      null;
    const conflictInspection = inspections.find((i) => i.conflictDetected) ?? null;
    const auditLogs = await AuditLog.find({ rfiId: rfi._id }).sort({ createdAt: -1 });

    res.json({
      rfi: serializeRfi(rfi),
      latestInspection,
      conflictResolution: conflictInspection?.conflictResolution ?? null,
      inspections,
      auditLogs,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Create Draft or Submitted RFI (Contractor)
router.post('/', requireAuth, requireRole('contractor', 'admin'), async (req: AuthRequest, res) => {
  try {
    const {
      projectName,
      packageName,
      chainageFrom,
      chainageTo,
      layer,
      description,
      remarks,
      status = 'Draft',
      targetLat = 28.6139,
      targetLng = 77.209,
    } = req.body as Record<string, unknown>;

    if (!projectName || !packageName || !chainageFrom || !chainageTo || !layer || !description) {
      res.status(400).json({ error: 'Missing required RFI fields.' });
      return;
    }

    const initialStatus = status === 'Submitted' ? 'Submitted' : 'Draft';
    const lengthMetres = calculateSectionLength(String(chainageFrom), String(chainageTo));
    const count = await RFI.countDocuments();
    const rfiCode = `RFI-2026-${String(419 + count + 1).padStart(4, '0')}`;

    const defaultEngineer = await User.findOne({ role: 'engineer' });
    const now = new Date();
    let deadlineAt: Date | undefined;
    if (initialStatus === 'Submitted') {
      const holidays = await Holiday.find();
      deadlineAt = calculateWorkingDayDeadline(
        now,
        holidays.map((h) => h.date),
        2
      );
    }

    const rfi = await RFI.create({
      rfiCode,
      projectName: String(projectName),
      packageName: String(packageName),
      contractorId: req.user!.userId,
      contractorName: req.user!.name,
      contractorCode: req.user!.code,
      assignedEngineerId: defaultEngineer?._id,
      assignedEngineerName: defaultEngineer?.name,
      chainageFrom: String(chainageFrom),
      chainageTo: String(chainageTo),
      lengthMetres,
      layer: String(layer),
      description: String(description),
      remarks: remarks ? String(remarks) : undefined,
      status: initialStatus,
      version: 1,
      targetLat: Number(targetLat),
      targetLng: Number(targetLng),
      submittedAt: initialStatus === 'Submitted' ? now : undefined,
      deadlineAt,
    });

    await recordAudit({
      entityType: 'RFI',
      entityId: String(rfi._id),
      rfiId: rfi._id as mongoose.Types.ObjectId,
      rfiCode: rfi.rfiCode,
      actorId: req.user!.userId,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: initialStatus === 'Submitted' ? 'RFI_CREATED_AND_SUBMITTED' : 'RFI_DRAFT_CREATED',
      newValue: { status: rfi.status, chainageFrom, chainageTo, layer },
    });

    if (initialStatus === 'Submitted' && defaultEngineer?.pushToken) {
      await sendExpoPushNotification(defaultEngineer.pushToken, {
        title: `New RFI Assigned: ${rfi.rfiCode}`,
        body: `${rfi.layer} (${rfi.chainageFrom} - ${rfi.chainageTo}) submitted for inspection.`,
        data: { rfiCode: rfi.rfiCode },
      });
    }

    res.status(201).json({ rfi: serializeRfi(rfi) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Edit RFI (Contractor allowed until inspection starts)
router.put('/:id', requireAuth, requireRole('contractor', 'admin'), async (req: AuthRequest, res) => {
  try {
    const rfi = await findRfiByIdOrCode(String(req.params.id));
    if (!rfi) {
      res.status(404).json({ error: 'RFI not found.' });
      return;
    }

    if (
      rfi.lockedForContractorEdit ||
      rfi.status === 'Inspected' ||
      rfi.status === 'Approved'
    ) {
      res.status(409).json({
        error: 'RFI is locked because inspection has already started or completed.',
      });
      return;
    }

    const oldSnapshot = {
      packageName: rfi.packageName,
      chainageFrom: rfi.chainageFrom,
      chainageTo: rfi.chainageTo,
      layer: rfi.layer,
      description: rfi.description,
    };

    const { packageName, chainageFrom, chainageTo, layer, description, remarks } = req.body as Record<
      string,
      string | undefined
    >;

    if (packageName !== undefined) rfi.packageName = packageName;
    if (chainageFrom !== undefined) rfi.chainageFrom = chainageFrom;
    if (chainageTo !== undefined) rfi.chainageTo = chainageTo;
    if (layer !== undefined) rfi.layer = layer;
    if (description !== undefined) rfi.description = description;
    if (remarks !== undefined) rfi.remarks = remarks;
    rfi.lengthMetres = calculateSectionLength(rfi.chainageFrom, rfi.chainageTo);
    rfi.version += 1;

    await rfi.save();

    await recordAudit({
      entityType: 'RFI',
      entityId: String(rfi._id),
      rfiId: rfi._id as mongoose.Types.ObjectId,
      rfiCode: rfi.rfiCode,
      actorId: req.user!.userId,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'RFI_EDITED',
      oldValue: oldSnapshot,
      newValue: {
        packageName: rfi.packageName,
        chainageFrom: rfi.chainageFrom,
        chainageTo: rfi.chainageTo,
        layer: rfi.layer,
        description: rfi.description,
        version: rfi.version,
      },
    });

    res.json({ rfi: serializeRfi(rfi) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Submit Draft or Correct & Resubmit Rejected RFI (max 2 resubmissions)
router.post('/:id/submit', requireAuth, requireRole('contractor', 'admin'), async (req: AuthRequest, res) => {
  try {
    const rfi = await findRfiByIdOrCode(String(req.params.id));
    if (!rfi) {
      res.status(404).json({ error: 'RFI not found.' });
      return;
    }

    const check = canResubmitRfi(rfi.status, rfi.resubmissionCount, rfi.closedPermanently);
    if (!check.allowed) {
      res.status(400).json({ error: check.reason });
      return;
    }

    const prevStatus = rfi.status;
    if (prevStatus === 'Rejected') {
      rfi.resubmissionCount += 1;
    }
    const now = new Date();
    const holidays = await Holiday.find();
    rfi.status = 'Submitted';
    rfi.lockedForContractorEdit = false;
    rfi.submittedAt = now;
    rfi.deadlineAt = calculateWorkingDayDeadline(
      now,
      holidays.map((h) => h.date),
      2
    );
    rfi.version += 1;
    await rfi.save();

    await recordAudit({
      entityType: 'RFI',
      entityId: String(rfi._id),
      rfiId: rfi._id as mongoose.Types.ObjectId,
      rfiCode: rfi.rfiCode,
      actorId: req.user!.userId,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: prevStatus === 'Rejected' ? 'RFI_RESUBMITTED' : 'RFI_SUBMITTED',
      field: 'status',
      oldValue: prevStatus,
      newValue: 'Submitted',
      metadata: { resubmissionCount: rfi.resubmissionCount, version: rfi.version },
    });

    if (rfi.assignedEngineerId) {
      const assignedEng = await User.findById(rfi.assignedEngineerId);
      if (assignedEng?.pushToken) {
        await sendExpoPushNotification(assignedEng.pushToken, {
          title:
            prevStatus === 'Rejected'
              ? `RFI Resubmitted: ${rfi.rfiCode}`
              : `New RFI Submitted: ${rfi.rfiCode}`,
          body: `${rfi.layer} (${rfi.chainageFrom} - ${rfi.chainageTo}) is ready for site inspection.`,
          data: { rfiCode: rfi.rfiCode },
        });
      }
    }

    res.json({ rfi: serializeRfi(rfi) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Lock RFI when engineer starts inspection
router.post('/:id/lock', requireAuth, requireRole('engineer', 'admin'), async (req: AuthRequest, res) => {
  try {
    const rfi = await findRfiByIdOrCode(String(req.params.id));
    if (!rfi) {
      res.status(404).json({ error: 'RFI not found.' });
      return;
    }
    if (!rfi.lockedForContractorEdit) {
      rfi.lockedForContractorEdit = true;
      await rfi.save();
      await recordAudit({
        entityType: 'RFI',
        entityId: String(rfi._id),
        rfiId: rfi._id as mongoose.Types.ObjectId,
        rfiCode: rfi.rfiCode,
        actorId: req.user!.userId,
        actorName: req.user!.name,
        actorRole: req.user!.role,
        action: 'RFI_LOCKED_FOR_INSPECTION',
        field: 'lockedForContractorEdit',
        oldValue: false,
        newValue: true,
      });
    }
    res.json({ rfi: serializeRfi(rfi) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Contractor uploads photo (idempotent by clientPhotoId)
router.post('/:id/photos', requireAuth, upload.single('photo'), async (req: AuthRequest, res) => {
  try {
    const rfi = await findRfiByIdOrCode(String(req.params.id));
    if (!rfi) {
      res.status(404).json({ error: 'RFI not found.' });
      return;
    }

    const clientPhotoId =
      (req.body?.clientPhotoId as string) || `photo-${Date.now()}`;
    const existing = rfi.contractorPhotos.find((p) => p.clientPhotoId === clientPhotoId);
    if (existing) {
      res.json({ photo: existing, deduplicated: true });
      return;
    }

    let storedUrl = (req.body?.url as string) || '';
    if (req.file) {
      const asset = await MediaAsset.create({
        filename: req.file.originalname || 'site_photo.jpg',
        contentType: req.file.mimetype || 'image/jpeg',
        sizeBytes: req.file.size,
        data: req.file.buffer,
      });
      storedUrl = `/api/media/${String(asset._id)}`;
    }

    const photoRecord = {
      clientPhotoId,
      filename: req.file?.originalname || (req.body?.filename as string) || 'site_photo.jpg',
      url: storedUrl,
      caption: req.body?.caption as string | undefined,
      chainageTag: req.body?.chainageTag as string | undefined,
      sizeBytes: req.file?.size,
      uploadedAt: new Date(),
    };

    rfi.contractorPhotos.push(photoRecord);
    await rfi.save();

    await recordAudit({
      entityType: 'Photo',
      entityId: clientPhotoId,
      rfiId: rfi._id as mongoose.Types.ObjectId,
      rfiCode: rfi.rfiCode,
      actorId: req.user!.userId,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'CONTRACTOR_PHOTO_ADDED',
      newValue: photoRecord.filename,
    });

    res.status(201).json({ photo: photoRecord, deduplicated: false });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
