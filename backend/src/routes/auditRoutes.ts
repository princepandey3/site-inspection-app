import { Router } from 'express';
import mongoose from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';
import { Holiday } from '../models/Holiday.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { RFI } from '../models/RFI.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { isRFIOverdue } from '../services/domainRules.js';

const router = Router();

// Persistent image media retrieval (survives ephemeral cloud container restarts)
router.get('/media/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(404).json({ error: 'Media not found.' });
      return;
    }
    const asset = await MediaAsset.findById(id);
    if (!asset) {
      res.status(404).json({ error: 'Media not found.' });
      return;
    }
    res.setHeader('Content-Type', asset.contentType || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    res.send(asset.data);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Immutable Audit Trail (Read-Only — no PUT/PATCH/DELETE endpoints exist)
router.get('/audit', requireAuth, async (req, res) => {
  try {
    const { rfiId, rfiCode } = req.query as { rfiId?: string; rfiCode?: string };
    const query: Record<string, unknown> = {};
    if (rfiId && mongoose.Types.ObjectId.isValid(rfiId)) {
      query.rfiId = rfiId;
    } else if (rfiCode) {
      query.rfiCode = rfiCode;
    }

    const logs = await AuditLog.find(query).sort({ createdAt: -1 }).limit(200);
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Holidays list (Variant C: working-day overdue calculation)
router.get('/holidays', requireAuth, async (_req, res) => {
  try {
    const holidays = await Holiday.find().sort({ date: 1 });
    res.json({ holidays });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/holidays', requireAuth, requireRole('admin', 'engineer'), async (req, res) => {
  try {
    const { date, name } = req.body as { date?: string; name?: string };
    if (!date || !name) {
      res.status(400).json({ error: 'date (YYYY-MM-DD) and name are required.' });
      return;
    }
    const holiday = await Holiday.findOneAndUpdate(
      { date },
      { date, name },
      { upsert: true, new: true }
    );
    res.status(201).json({ holiday });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Contractor Dashboard KPIs
router.get('/dashboard/contractor', requireAuth, async (_req, res) => {
  try {
    const all = await RFI.find();
    const total = all.length;
    const pending = all.filter((r) => r.status === 'Submitted' || r.status === 'Inspected').length;
    const approved = all.filter((r) => r.status === 'Approved').length;
    const rejected = all.filter((r) => r.status === 'Rejected').length;
    const overdue = all.filter((r) => isRFIOverdue(r.status, r.submittedAt, r.deadlineAt)).length;

    res.json({ total, pending, approved, rejected, overdue });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Engineer Dashboard KPIs + Overdue per Engineer (Stretch goal)
router.get('/dashboard/engineer', requireAuth, async (_req, res) => {
  try {
    const all = await RFI.find();
    const total = all.length;
    const overdueList = all.filter((r) => isRFIOverdue(r.status, r.submittedAt, r.deadlineAt));
    const pending = all.filter((r) => r.status === 'Submitted').length;
    const completed = all.filter((r) => r.status === 'Approved' || r.status === 'Rejected').length;

    const overduePerEngineer: Record<string, number> = {};
    for (const r of overdueList) {
      const key = r.assignedEngineerName || 'Unassigned';
      overduePerEngineer[key] = (overduePerEngineer[key] || 0) + 1;
    }

    res.json({
      total,
      pending,
      overdue: overdueList.length,
      completed,
      overduePerEngineer,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
