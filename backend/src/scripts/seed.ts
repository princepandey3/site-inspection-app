import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { RFI } from '../models/RFI.js';
import { Holiday } from '../models/Holiday.js';
import { AuditLog } from '../models/AuditLog.js';
import { calculateWorkingDayDeadline } from '../services/domainRules.js';

async function seed() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/site_inspection';
  await mongoose.connect(uri);

  await Promise.all([
    User.deleteMany({}),
    RFI.deleteMany({}),
    Holiday.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('Contractor@2026', 10);
  const engHash = await bcrypt.hash('Inspect#2024', 10);

  const contractor = await User.create({
    name: 'ABC Contractors',
    email: 'ops@abccontractors.com',
    passwordHash,
    role: 'contractor',
    code: 'CTR-048',
    companyName: 'ABC Contractors Ltd.',
    phone: '+91 98204 51190',
    address: 'Plot 42, Infrastructure Park, Sector 18, Pune 411019',
  });

  const engineer = await User.create({
    name: 'Rahul Sharma',
    email: 'rahul.sharma@rowdic.com',
    passwordHash: engHash,
    role: 'engineer',
    code: 'QA-9810',
    phone: '+91 98111 22334',
  });

  const holidays = await Holiday.insertMany([
    { date: '2026-01-26', name: 'Republic Day' },
    { date: '2026-08-15', name: 'Independence Day' },
    { date: '2026-10-02', name: 'Gandhi Jayanti' },
  ]);
  const holidayDates = holidays.map((h) => h.date);

  const now = new Date();
  const threeDaysAgo = new Date(now.getTime() - 72 * 3600 * 1000);

  const createdRfis = await RFI.insertMany([
    {
      rfiCode: 'RFI-2026-001',
      projectName: 'NH-44 Four-Laning & Bypass Corridor',
      packageName: 'NH-44 Pkg 3',
      contractorId: contractor._id,
      contractorName: contractor.name,
      contractorCode: contractor.code,
      assignedEngineerId: engineer._id,
      assignedEngineerName: engineer.name,
      chainageFrom: '2+000',
      chainageTo: '2+500',
      lengthMetres: 500,
      layer: 'Subgrade',
      description:
        'Subgrade preparation completed and ready for inspection. Field moisture adjustments and roller compaction passes verified by sub-contractor QC teams.',
      status: 'Submitted',
      version: 3,
      targetLat: 28.6139,
      targetLng: 77.209,
      submittedAt: threeDaysAgo,
      deadlineAt: calculateWorkingDayDeadline(threeDaysAgo, holidayDates, 2),
    },
    {
      rfiCode: 'RFI-2026-0418',
      projectName: 'NH-44 Four-Laning & Bypass Corridor',
      packageName: 'NH-44 Pkg 3',
      contractorId: contractor._id,
      contractorName: contractor.name,
      contractorCode: contractor.code,
      assignedEngineerId: engineer._id,
      assignedEngineerName: engineer.name,
      chainageFrom: '3+000',
      chainageTo: '3+500',
      lengthMetres: 500,
      layer: 'Wet Mix Macadam (WMM)',
      description:
        'Completed 250 mm compacted Wet Mix Macadam (WMM) layer along LHS carriageway from CH 3+000 to CH 3+500.',
      status: 'Submitted',
      version: 1,
      targetLat: 28.6142,
      targetLng: 77.2094,
      submittedAt: now,
      deadlineAt: calculateWorkingDayDeadline(now, holidayDates, 2),
    },
    {
      rfiCode: 'RFI-2026-0417',
      projectName: 'NH-44 Four-Laning & Bypass Corridor',
      packageName: 'NH-44 Pkg 1',
      contractorId: contractor._id,
      contractorName: contractor.name,
      contractorCode: contractor.code,
      assignedEngineerId: engineer._id,
      assignedEngineerName: engineer.name,
      chainageFrom: '4+150',
      chainageTo: '4+600',
      lengthMetres: 450,
      layer: 'Wet Mix Macadam (WMM)',
      description:
        'Wet Mix Macadam base course finished to camber tolerance and checked for field dry density.',
      status: 'Approved',
      version: 1,
      lockedForContractorEdit: true,
      targetLat: 28.615,
      targetLng: 77.21,
      submittedAt: threeDaysAgo,
      decisionAt: now,
    },
    {
      rfiCode: 'RFI-2026-0416',
      projectName: 'NH-44 Four-Laning & Bypass Corridor',
      packageName: 'NH-44 Pkg 2',
      contractorId: contractor._id,
      contractorName: contractor.name,
      contractorCode: contractor.code,
      assignedEngineerId: engineer._id,
      assignedEngineerName: engineer.name,
      chainageFrom: '7+800',
      chainageTo: '8+150',
      lengthMetres: 350,
      layer: 'Granular Sub-base (GSB)',
      description:
        'Granular Sub-base (GSB) drainage layer rolled and prepared for density and gradation check.',
      status: 'Rejected',
      version: 1,
      lockedForContractorEdit: true,
      resubmissionCount: 1,
      targetLat: 28.616,
      targetLng: 77.211,
      submittedAt: threeDaysAgo,
      decisionAt: now,
    },
  ]);

  await AuditLog.create({
    entityType: 'RFI',
    entityId: String(createdRfis[0]._id),
    rfiId: createdRfis[0]._id,
    rfiCode: createdRfis[0].rfiCode,
    actorId: String(contractor._id),
    actorName: contractor.name,
    actorRole: contractor.role,
    action: 'SEED_INITIALIZED',
    newValue: { status: 'Submitted' },
  });

  console.log('Seeded users, holidays, and 4 RFIs successfully.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
