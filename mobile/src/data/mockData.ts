export type RFIStatus =
  | 'Pending'
  | 'Overdue'
  | 'Submitted'
  | 'Inspected'
  | 'Approved'
  | 'Rejected';

export interface ContractorPhotoItem {
  clientPhotoId: string;
  filename: string;
  url: string;
  caption?: string;
  chainageTag?: string;
}

export interface EngineerPhotoItem {
  clientPhotoId: string;
  filename: string;
  url: string;
  chainageTag?: string;
  label?: string;
  uploadedAt?: string;
}

export interface RFIItem {
  id: string;
  title: string;
  section: string;
  projectName?: string;
  chainage: string;
  lengthMetres?: number;
  status: RFIStatus;
  timeLabel: string;
  dueLabel?: string;
  contractor: string;
  layer: string;
  inspector: string;
  description: string;
  version?: number;
  targetLat?: number;
  targetLng?: number;
  conflictResolution?: string;
  rejectionReason?: string;
  inspectionNotes?: string;
  contractorPhotos?: ContractorPhotoItem[];
  engineerPhotos?: EngineerPhotoItem[];
}

export interface SyncItem {
  id: string;
  title: string;
  subtitle: string;
  type: 'RFI' | 'Photo' | 'Checklist';
  status: 'Pending' | 'Synced' | 'Failed';
  size: string;
  timestamp: string;
}

export const USER_PROFILE = {
  name: 'Rahul Sharma',
  initials: 'RS',
  role: 'Senior Field QA Inspector',
  project: 'NH-48 Project • Field QA',
  email: 'rahul.sharma@rowdic.com',
  employeeId: 'QA-9810',
  corridor: 'KM 06+900 to KM 13+200',
  appVersion: 'Rowdic Engineering Systems • v2.4',
};

export const DASHBOARD_RFIS: RFIItem[] = [
  {
    id: 'RFI-1042',
    title: 'WMM Layer 2 Compaction',
    section: 'NH-48 Ext • Gurugram Section',
    chainage: 'Chainage 12+400 – 12+800',
    status: 'Pending',
    timeLabel: '08:30 AM',
    contractor: 'ABC Contractors Ltd.',
    layer: 'WMM Layer 2',
    inspector: 'Rahul Sharma',
    description:
      'Field density and moisture content verification for WMM Layer 2 prior to prime coat application.',
  },
  {
    id: 'RFI-1039',
    title: 'GSB Gradation & Moisture Check',
    section: 'NH-48 Ext • Package 2',
    chainage: 'Chainage 08+150 – 08+500',
    status: 'Overdue',
    timeLabel: 'Yesterday',
    dueLabel: 'Due yesterday • 24h delay',
    contractor: 'ABC Contractors Ltd.',
    layer: 'GSB Layer 1',
    inspector: 'Rahul Sharma',
    description:
      'Sieve analysis gradation check and OMC verification for newly laid GSB stretch.',
  },
  {
    id: 'RFI-1036',
    title: 'DBM Core Compaction Test',
    section: 'NH-48 Ext • Package 2',
    chainage: 'Chainage 06+900 – 07+300',
    status: 'Approved',
    timeLabel: '24 Oct',
    contractor: 'ABC Contractors Ltd.',
    layer: 'DBM 50mm Bituminous',
    inspector: 'Rahul Sharma',
    description:
      'Core extraction and laboratory bulk density testing completed. Meets 98% Marshall density.',
  },
];

export const MOCK_RFIS: RFIItem[] = [
  {
    id: 'RFI-2026-001',
    title: 'WMM Layer 2',
    section: 'NH-48 Express Corridor (Package 2)',
    chainage: 'CH 12+400 - 12+850 (LHS)',
    status: 'Overdue',
    timeLabel: '23 Oct 2026, 04:30 PM',
    dueLabel: 'Due yesterday • 24h delay',
    contractor: 'ABC Contractors Ltd.',
    layer: 'WMM Layer 2',
    inspector: 'Rahul Sharma',
    description:
      'Subgrade preparation completed and ready for inspection. Field moisture adjustments and roller compaction passes verified by sub-contractor QC teams.',
  },
  {
    id: 'RFI-2026-004',
    title: 'GSB Layer 1',
    section: 'Gurugram Bypass Ext. (Package 1)',
    chainage: 'CH 08+150 - 08+600 (RHS)',
    status: 'Submitted',
    timeLabel: 'Today, 08:15 AM',
    dueLabel: 'Pending site inspection',
    contractor: 'ABC Contractors Ltd.',
    layer: 'GSB Layer 1',
    inspector: 'Rahul Sharma',
    description:
      'Granular Sub-Base layer 1 laid and compacted. Ready for gradation and field moisture verification.',
  },
  {
    id: 'RFI-2026-007',
    title: 'DBM 50mm Bituminous',
    section: 'NH-48 Express Corridor (Package 2)',
    chainage: 'CH 14+200 - 14+500 (Med.)',
    status: 'Inspected',
    timeLabel: '22 Oct 2026, 11:20 AM',
    dueLabel: 'Pending QA sign-off',
    contractor: 'ABC Contractors Ltd.',
    layer: 'DBM 50mm Bituminous',
    inspector: 'Rahul Sharma',
    description:
      'Bituminous macadam surface temperature and roller pass inspection completed; awaiting final QA sign-off.',
  },
  {
    id: 'RFI-2026-012',
    title: 'Subgrade Top 500mm',
    section: 'Sohna Elevated Link (Package 3)',
    chainage: 'CH 04+100 - 04+350',
    status: 'Approved',
    timeLabel: '20 Oct 2026, 02:45 PM',
    dueLabel: 'Certified by Team Lead',
    contractor: 'ABC Contractors Ltd.',
    layer: 'Subgrade Top 500mm',
    inspector: 'Rahul Sharma',
    description:
      'Subgrade top 500mm compaction and proof rolling verified and certified by Team Lead.',
  },
  ...DASHBOARD_RFIS,
];

export const MOCK_SYNC_ITEMS: SyncItem[] = [
  {
    id: 'SYNC-01',
    title: 'RFI-1042 Inspection Draft',
    subtitle: 'WMM Layer 2 Compaction • 3 photos',
    type: 'RFI',
    status: 'Pending',
    size: '4.2 MB',
    timestamp: 'Today, 10:42 AM',
  },
  {
    id: 'SYNC-02',
    title: 'Site Photo Batch #14',
    subtitle: 'Chainage 12+400 geo-tagged evidence',
    type: 'Photo',
    status: 'Pending',
    size: '8.7 MB',
    timestamp: 'Today, 10:38 AM',
  },
  {
    id: 'SYNC-03',
    title: 'RFI-1036 Final Sign-off',
    subtitle: 'DBM Core Compaction Test',
    type: 'Checklist',
    status: 'Synced',
    size: '1.1 MB',
    timestamp: 'Yesterday, 05:15 PM',
  },
  {
    id: 'SYNC-04',
    title: 'GSB Gradation Lab Sheet',
    subtitle: 'RFI-1039 attachment',
    type: 'Photo',
    status: 'Failed',
    size: '2.4 MB',
    timestamp: 'Yesterday, 04:00 PM',
  },
];
