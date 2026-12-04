import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import bcrypt from 'bcryptjs';

import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { RFI } from '../models/RFI.js';
import { Inspection } from '../models/Inspection.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { AuditLog } from '../models/AuditLog.js';
import { Holiday } from '../models/Holiday.js';
import {
  calculateWorkingDayDeadline,
  evaluateHonestTimes,
  resolveInspectionConflict,
} from '../services/domainRules.js';

let mongod: MongoMemoryServer;
const app = createApp();

let contractorToken = '';
let engineer1Token = '';
let engineer2Token = '';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  await mongoose.connection.db?.dropDatabase();
  await Promise.all([
    User.createIndexes(),
    RFI.createIndexes(),
    Inspection.createIndexes(),
    Holiday.createIndexes(),
    AuditLog.createIndexes(),
  ]);

  const hash = await bcrypt.hash('pass1234', 10);
  await User.create([
    {
      name: 'ABC Contractors',
      email: 'contractor@test.com',
      passwordHash: hash,
      role: 'contractor',
      code: 'CTR-048',
    },
    {
      name: 'Rahul Sharma',
      email: 'eng1@test.com',
      passwordHash: hash,
      role: 'engineer',
      code: 'QA-01',
    },
    {
      name: 'Vikram Patel',
      email: 'eng2@test.com',
      passwordHash: hash,
      role: 'engineer',
      code: 'QA-02',
    },
  ]);

  const cLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'contractor@test.com', password: 'pass1234' });
  contractorToken = cLogin.body.token;

  const e1Login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'eng1@test.com', password: 'pass1234' });
  engineer1Token = e1Login.body.token;

  const e2Login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'eng2@test.com', password: 'pass1234' });
  engineer2Token = e2Login.body.token;
});

describe('SiteInspect Backend Assignment Suite', () => {
  it('enforces RFI status flow (Draft -> Submitted -> Rejected -> Resubmit max twice -> Locked after inspection)', async () => {
    // 1. Create Draft RFI
    const createRes = await request(app)
      .post('/api/rfis')
      .set('Authorization', `Bearer ${contractorToken}`)
      .send({
        projectName: 'NH-44 Corridor',
        packageName: 'NH-44 Pkg 3',
        chainageFrom: '2+000',
        chainageTo: '2+500',
        layer: 'Subgrade',
        description: 'Subgrade prepared',
        status: 'Draft',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.rfi.status).toBe('Draft');
    expect(createRes.body.rfi.lengthMetres).toBe(500);
    const rfiCode = createRes.body.rfi.rfiCode;

    // 2. Edit Draft -> version increments
    const editRes = await request(app)
      .put(`/api/rfis/${rfiCode}`)
      .set('Authorization', `Bearer ${contractorToken}`)
      .send({ description: 'Subgrade compacted & leveled' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.rfi.version).toBe(2);

    // 3. Submit Draft -> Submitted
    const subRes = await request(app)
      .post(`/api/rfis/${rfiCode}/submit`)
      .set('Authorization', `Bearer ${contractorToken}`);
    expect(subRes.status).toBe(200);
    expect(subRes.body.rfi.status).toBe('Submitted');

    // 4. Engineer rejects -> Rejected
    const rej1 = await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer1Token}`)
      .send({
        clientInspectionId: 'insp-rej-1',
        rfiCode,
        clientRfiVersion: 3,
        decision: 'Rejected',
        rejectionReason: 'Density 95.2% < 97%',
        deviceCapturedAt: new Date().toISOString(),
        gps: { lat: 28.6139, lng: 77.209 },
      });
    expect(rej1.status).toBe(201);
    expect(rej1.body.rfi.status).toBe('Rejected');

    // 5. Resubmission #1 & #2 allowed, 3rd rejection closes permanently
    const resub1 = await request(app)
      .post(`/api/rfis/${rfiCode}/submit`)
      .set('Authorization', `Bearer ${contractorToken}`);
    expect(resub1.status).toBe(200);
    expect(resub1.body.rfi.resubmissionCount).toBe(1);

    await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer1Token}`)
      .send({
        clientInspectionId: 'insp-rej-2',
        rfiCode,
        clientRfiVersion: 4,
        decision: 'Rejected',
        rejectionReason: 'Moisture still high',
        deviceCapturedAt: new Date().toISOString(),
        gps: { lat: 28.6139, lng: 77.209 },
      });

    const resub2 = await request(app)
      .post(`/api/rfis/${rfiCode}/submit`)
      .set('Authorization', `Bearer ${contractorToken}`);
    expect(resub2.status).toBe(200);
    expect(resub2.body.rfi.resubmissionCount).toBe(2);

    const rej3 = await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer1Token}`)
      .send({
        clientInspectionId: 'insp-rej-3',
        rfiCode,
        clientRfiVersion: 5,
        decision: 'Rejected',
        rejectionReason: 'Failed 3rd check',
        deviceCapturedAt: new Date().toISOString(),
        gps: { lat: 28.6139, lng: 77.209 },
      });
    expect(rej3.body.rfi.closedPermanently).toBe(true);

    // 6. Attempt 3rd resubmission -> blocked
    const resub3 = await request(app)
      .post(`/api/rfis/${rfiCode}/submit`)
      .set('Authorization', `Bearer ${contractorToken}`);
    expect(resub3.status).toBe(400);

    // 7. Contractor cannot edit locked RFI
    const blockedEdit = await request(app)
      .put(`/api/rfis/${rfiCode}`)
      .set('Authorization', `Bearer ${contractorToken}`)
      .send({ description: 'Sneaky edit' });
    expect(blockedEdit.status).toBe(409);
  });

  it('duplicate-safe sync: retrying inspection + 3 photos after network break creates exactly 1 inspection and 3 photos', async () => {
    const createRes = await request(app)
      .post('/api/rfis')
      .set('Authorization', `Bearer ${contractorToken}`)
      .send({
        projectName: 'NH-44 Corridor',
        packageName: 'NH-44 Pkg 3',
        chainageFrom: '2+000',
        chainageTo: '2+500',
        layer: 'WMM',
        description: 'WMM Layer 2',
        status: 'Submitted',
      });
    const rfiCode = createRes.body.rfi.rfiCode;
    const clientInspectionId = 'offline-uuid-999';

    // First sync attempt
    const sync1 = await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer1Token}`)
      .send({
        clientInspectionId,
        rfiCode,
        clientRfiVersion: 1,
        notes: 'All good',
        decision: 'Approved',
        deviceCapturedAt: new Date().toISOString(),
        gps: { lat: 28.6139, lng: 77.209 },
      });
    expect(sync1.status).toBe(201);
    expect(sync1.body.deduplicated).toBe(false);

    // Retry sync attempt (simulating app restart / network drop)
    const sync2 = await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer1Token}`)
      .send({
        clientInspectionId,
        rfiCode,
        clientRfiVersion: 1,
        notes: 'All good',
        decision: 'Approved',
        deviceCapturedAt: new Date().toISOString(),
        gps: { lat: 28.6139, lng: 77.209 },
      });
    expect(sync2.status).toBe(200);
    expect(sync2.body.deduplicated).toBe(true);

    // Upload 3 photos, then retry all 3 uploads
    for (const pid of ['photo-1', 'photo-2', 'photo-3']) {
      const p1 = await request(app)
        .post(`/api/sync/inspections/${clientInspectionId}/photos`)
        .set('Authorization', `Bearer ${engineer1Token}`)
        .send({ clientPhotoId: pid, filename: `${pid}.jpg`, chainageTag: 'CH 2+120' });
      expect(p1.status).toBe(201);

      const pRetry = await request(app)
        .post(`/api/sync/inspections/${clientInspectionId}/photos`)
        .set('Authorization', `Bearer ${engineer1Token}`)
        .send({ clientPhotoId: pid, filename: `${pid}.jpg`, chainageTag: 'CH 2+120' });
      expect(pRetry.status).toBe(200);
      expect(pRetry.body.deduplicated).toBe(true);
    }

    const totalInspections = await Inspection.countDocuments({ rfiCode });
    const savedInspection = await Inspection.findOne({ clientInspectionId });
    expect(totalInspections).toBe(1);
    expect(savedInspection?.photos.length).toBe(3);

    // Parallel concurrency burst (Promise.all) for inspection + multipart photo upload
    const parallelInspId = 'offline-uuid-parallel-1';
    const parallelPayload = {
      clientInspectionId: parallelInspId,
      rfiCode,
      clientRfiVersion: 1,
      notes: 'Concurrent retry burst',
      decision: 'Approved',
      deviceCapturedAt: new Date().toISOString(),
      gps: { lat: 28.6139, lng: 77.209 },
    };
    const [concInsp1, concInsp2] = await Promise.all([
      request(app)
        .post('/api/sync/inspections')
        .set('Authorization', `Bearer ${engineer1Token}`)
        .send(parallelPayload),
      request(app)
        .post('/api/sync/inspections')
        .set('Authorization', `Bearer ${engineer1Token}`)
        .send(parallelPayload),
    ]);
    expect([concInsp1.status, concInsp2.status].sort()).toEqual([200, 201]);
    expect([concInsp1.body.deduplicated, concInsp2.body.deduplicated].sort()).toEqual([false, true]);
    expect(await Inspection.countDocuments({ clientInspectionId: parallelInspId })).toBe(1);

    const fakeJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const [concPhoto1, concPhoto2] = await Promise.all([
      request(app)
        .post(`/api/sync/inspections/${parallelInspId}/photos`)
        .set('Authorization', `Bearer ${engineer1Token}`)
        .field('clientPhotoId', 'parallel-photo-1')
        .field('chainageTag', 'CH 2+250')
        .attach('photo', fakeJpeg, 'parallel.jpg'),
      request(app)
        .post(`/api/sync/inspections/${parallelInspId}/photos`)
        .set('Authorization', `Bearer ${engineer1Token}`)
        .field('clientPhotoId', 'parallel-photo-1')
        .field('chainageTag', 'CH 2+250')
        .attach('photo', fakeJpeg, 'parallel.jpg'),
    ]);
    expect([concPhoto1.status, concPhoto2.status].sort()).toEqual([200, 201]);
    expect([concPhoto1.body.deduplicated, concPhoto2.body.deduplicated].sort()).toEqual([
      false,
      true,
    ]);
    const parallelSaved = await Inspection.findOne({ clientInspectionId: parallelInspId });
    expect(parallelSaved?.photos.length).toBe(1);
    expect(await MediaAsset.countDocuments()).toBe(1);
  });

  it('conflict rule: rejection always wins over approval regardless of order, and detects contractor offline edits', async () => {
    const createRes = await request(app)
      .post('/api/rfis')
      .set('Authorization', `Bearer ${contractorToken}`)
      .send({
        projectName: 'NH-44 Corridor',
        packageName: 'NH-44 Pkg 1',
        chainageFrom: '4+000',
        chainageTo: '4+500',
        layer: 'DBM',
        description: 'DBM laid',
        status: 'Submitted',
      });
    const rfiCode = createRes.body.rfi.rfiCode;

    // Engineer 1 approves
    const approveRes = await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer1Token}`)
      .send({
        clientInspectionId: 'eng1-approve',
        rfiCode,
        clientRfiVersion: 1,
        decision: 'Approved',
        deviceCapturedAt: new Date().toISOString(),
        gps: { lat: 28.6139, lng: 77.209 },
      });
    expect(approveRes.body.rfi.status).toBe('Approved');

    // Engineer 2 (who was offline) syncs Rejection -> Rejection wins!
    const rejectRes = await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer2Token}`)
      .send({
        clientInspectionId: 'eng2-reject',
        rfiCode,
        clientRfiVersion: 1,
        decision: 'Rejected',
        rejectionReason: 'Edge raveling observed',
        deviceCapturedAt: new Date().toISOString(),
        gps: { lat: 28.6139, lng: 77.209 },
      });
    expect(rejectRes.status).toBe(201);
    expect(rejectRes.body.conflict.detected).toBe(true);
    expect(rejectRes.body.conflict.code).toBe('REJECTION_WINS_OVER_APPROVAL');
    expect(rejectRes.body.rfi.status).toBe('Rejected');

    // Pure conflict rule unit checks (reverse order & contractor edit mismatch)
    const reverse = resolveInspectionConflict({
      currentRfiStatus: 'Rejected',
      currentRfiVersion: 1,
      clientRfiVersion: 1,
      incomingDecision: 'Approved',
    });
    expect(reverse.finalRfiStatus).toBe('Rejected');
    expect(reverse.resolutionCode).toBe('REJECTION_PRESERVED');

    const versionMismatch = resolveInspectionConflict({
      currentRfiStatus: 'Submitted',
      currentRfiVersion: 3,
      clientRfiVersion: 1,
      incomingDecision: 'Approved',
    });
    expect(versionMismatch.conflictDetected).toBe(true);
    expect(versionMismatch.resolutionCode).toBe('CONTRACTOR_EDITED_OFFLINE');

    // Combined conflict: concurrent approval + contractor edit version mismatch preserves both notes
    const combined = resolveInspectionConflict({
      currentRfiStatus: 'Rejected',
      currentRfiVersion: 3,
      clientRfiVersion: 1,
      incomingDecision: 'Approved',
    });
    expect(combined.conflictDetected).toBe(true);
    expect(combined.resolutionCode).toBe('REJECTION_PRESERVED');
    expect(combined.resolutionMessage).toContain('contractor edit (v1 -> v3)');

    // Reverse live sync: Rejected first by eng1, then offline Approval synced by eng2 -> Rejection inspection remains activeInspectionId
    const revCreate = await request(app)
      .post('/api/rfis')
      .set('Authorization', `Bearer ${contractorToken}`)
      .send({
        projectName: 'NH-44 Corridor',
        packageName: 'NH-44 Pkg 2',
        chainageFrom: '6+000',
        chainageTo: '6+500',
        layer: 'GSB',
        description: 'GSB ready',
        status: 'Submitted',
      });
    const revCode = revCreate.body.rfi.rfiCode;

    await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer1Token}`)
      .send({
        clientInspectionId: 'rev-eng1-reject',
        rfiCode: revCode,
        clientRfiVersion: 1,
        decision: 'Rejected',
        rejectionReason: 'Layer thickness short by 25mm',
        deviceCapturedAt: new Date().toISOString(),
        gps: { lat: 28.6139, lng: 77.209 },
      });

    const lateApprove = await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer2Token}`)
      .send({
        clientInspectionId: 'rev-eng2-approve',
        rfiCode: revCode,
        clientRfiVersion: 1,
        decision: 'Approved',
        deviceCapturedAt: new Date().toISOString(),
        gps: { lat: 28.6139, lng: 77.209 },
      });
    expect(lateApprove.status).toBe(201);
    expect(lateApprove.body.conflict.code).toBe('REJECTION_PRESERVED');
    expect(lateApprove.body.rfi.status).toBe('Rejected');

    const revDetail = await request(app)
      .get(`/api/rfis/${revCode}`)
      .set('Authorization', `Bearer ${contractorToken}`);
    expect(revDetail.status).toBe(200);
    expect(revDetail.body.latestInspection.decision).toBe('Rejected');
    expect(revDetail.body.latestInspection.rejectionReason).toBe('Layer thickness short by 25mm');
    expect(revDetail.body.conflictResolution).toContain('Rejection always wins');
  });

  it('flags honest times (>24h late sync / future phone clock), enforces 200m GPS rule, working-day deadline, and immutable audit log', async () => {
    // Honest times checks
    const serverNow = new Date('2026-12-03T12:00:00Z');
    const futurePhone = new Date('2026-12-03T12:30:00Z');
    const twoDaysOld = new Date('2026-12-01T10:00:00Z');

    expect(evaluateHonestTimes(futurePhone, serverNow).clockSuspiciousFlag).toBe(true);
    expect(evaluateHonestTimes(twoDaysOld, serverNow).lateSyncFlag).toBe(true);

    // Working-day deadline skips Sunday (2026-12-06 is Sunday) and Holiday (2026-12-05)
    const friday = new Date('2026-12-04T10:00:00Z');
    const deadline = calculateWorkingDayDeadline(friday, ['2026-12-05'], 2);
    // Skips Dec 5 (holiday) and Dec 6 (Sunday) -> Dec 7 (day 1) -> Dec 8 (day 2)
    expect(deadline.toISOString().slice(0, 10)).toBe('2026-12-08');

    // GPS > 200m requires deviationReason
    const rfiRes = await request(app)
      .post('/api/rfis')
      .set('Authorization', `Bearer ${contractorToken}`)
      .send({
        projectName: 'NH-44 Corridor',
        packageName: 'NH-44 Pkg 3',
        chainageFrom: '2+000',
        chainageTo: '2+500',
        layer: 'Subgrade',
        description: 'Check GPS',
        status: 'Submitted',
        targetLat: 28.6139,
        targetLng: 77.209,
      });
    const rfiCode = rfiRes.body.rfi.rfiCode;

    const farGpsNoReason = await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer1Token}`)
      .send({
        clientInspectionId: 'gps-far-1',
        rfiCode,
        decision: 'Approved',
        deviceCapturedAt: new Date().toISOString(),
        gps: { lat: 28.62, lng: 77.22 }, // > 1 km away
      });
    expect(farGpsNoReason.status).toBe(400);

    const farGpsWithReason = await request(app)
      .post('/api/sync/inspections')
      .set('Authorization', `Bearer ${engineer1Token}`)
      .send({
        clientInspectionId: 'gps-far-2',
        rfiCode,
        decision: 'Approved',
        deviceCapturedAt: new Date().toISOString(),
        gps: {
          lat: 28.62,
          lng: 77.22,
          deviationReason: 'Standing at nearest safe service road shoulder',
        },
      });
    expect(farGpsWithReason.status).toBe(201);
    expect(farGpsWithReason.body.inspection.gps.outOfBoundsFlag).toBe(true);

    // Immutable audit trail cannot be updated or deleted
    await expect(
      AuditLog.updateOne({ rfiCode }, { $set: { action: 'TAMPERED' } })
    ).rejects.toThrow(/immutable/i);
    await expect(AuditLog.deleteOne({ rfiCode })).rejects.toThrow(/immutable/i);
  });
});
