import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from './app.js';
import { User } from './models/User.js';
import { Holiday } from './models/Holiday.js';
import { RFI } from './models/RFI.js';
import { calculateSectionLength, calculateWorkingDayDeadline } from './services/domainRules.js';

const PORT = Number(process.env.PORT || 4000);
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/site_inspection';

async function ensureSampleDataSeeded() {
  const userCount = await User.countDocuments();
  if (userCount > 0) return;

  const contractorPass = await bcrypt.hash('Contractor@2026', 10);
  const engineerPass = await bcrypt.hash('Inspect#2024', 10);

  const contractor = await User.create({
    name: 'ABC Contractors Ltd.',
    email: 'ops@abccontractors.com',
    passwordHash: contractorPass,
    role: 'contractor',
    code: 'CTR-2041',
    companyName: 'ABC Contractors Ltd.',
    phone: '+91 98110 22334',
    address: 'Plot 14, NH-44 Project Office, Gurugram',
  });

  const engineer = await User.create({
    name: 'Rahul Sharma',
    email: 'rahul.sharma@rowdic.com',
    passwordHash: engineerPass,
    role: 'engineer',
    code: 'ENG-1024',
    phone: '+91 98200 11223',
  });

  const holidays = ['2026-01-26', '2026-08-15', '2026-10-02'];
  await Holiday.insertMany([
    { date: '2026-01-26', name: 'Republic Day' },
    { date: '2026-08-15', name: 'Independence Day' },
    { date: '2026-10-02', name: 'Gandhi Jayanti' },
  ]);

  const now = new Date();
  const threeDaysAgo = new Date(now.getTime() - 72 * 3600 * 1000);

  await RFI.create([
    {
      rfiCode: 'RFI-2026-001',
      projectName: 'NH-44 Four-Laning & Bypass Corridor',
      packageName: 'NH-44 Pkg 1',
      contractorId: contractor._id,
      contractorName: contractor.name,
      contractorCode: contractor.code,
      assignedEngineerId: engineer._id,
      assignedEngineerName: engineer.name,
      chainageFrom: '2+000',
      chainageTo: '2+500',
      lengthMetres: calculateSectionLength('2+000', '2+500'),
      layer: 'Subgrade (Layer 01)',
      description: 'Subgrade surface compaction & moisture content check ready for inspection.',
      status: 'Submitted',
      version: 1,
      targetLat: 28.6139,
      targetLng: 77.209,
      submittedAt: threeDaysAgo,
      deadlineAt: calculateWorkingDayDeadline(threeDaysAgo, holidays, 2),
    },
    {
      rfiCode: 'RFI-2026-002',
      projectName: 'NH-44 Four-Laning & Bypass Corridor',
      packageName: 'NH-44 Pkg 2',
      contractorId: contractor._id,
      contractorName: contractor.name,
      contractorCode: contractor.code,
      assignedEngineerId: engineer._id,
      assignedEngineerName: engineer.name,
      chainageFrom: '4+200',
      chainageTo: '4+700',
      lengthMetres: calculateSectionLength('4+200', '4+700'),
      layer: 'Wet Mix Macadam (WMM)',
      description: 'WMM 250 mm compacted layer ready for field density verification.',
      status: 'Submitted',
      version: 1,
      targetLat: 28.615,
      targetLng: 77.211,
      submittedAt: now,
      deadlineAt: calculateWorkingDayDeadline(now, holidays, 2),
    },
  ]);
  console.log('Auto-seeded sample users, holidays, and RFIs into empty database.');
}

async function start() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');
  await ensureSampleDataSeeded();

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`SiteInspect backend listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
