export type ContractorRFIStatus =
  | 'Draft'
  | 'Submitted'
  | 'Inspected'
  | 'Approved'
  | 'Rejected'
  | 'Overdue'
  | 'Pending';

export interface ContractorRFI {
  id: string;
  packageName: string;
  projectName: string;
  layer: string;
  layerShort: string;
  startChainage: string;
  endChainage: string;
  startKm: string;
  endKm: string;
  lengthMetres: number;
  submittedDate: string;
  updatedDate: string;
  status: ContractorRFIStatus;
  description: string;
  assignedEngineer: string;
}

export const CONTRACTOR_PROFILE = {
  companyName: 'ABC Contractors',
  initials: 'AB',
  contractorId: 'CTR-048',
  email: 'ops@abccontractors.com',
  phone: '+91 98204 51190',
  address: 'Plot 42, Infrastructure Park, Sector 18, Pune 411019',
  role: 'Contractor',
  createdAt: '14 Jan 2025',
  lastLogin: '02 Dec 2026, 08:42',
};

export const SITE_PHOTOS = {
  subgrade: '/images/site_photo_subgrade.jpg',
  wmm: '/images/site_photo_wmm_layer.jpg',
  asphalt: '/images/site_photo_asphalt_paving.jpg',
  hero: '/images/highway_construction_hero.jpg',
};

export const INITIAL_CONTRACTOR_RFIS: ContractorRFI[] = [
  {
    id: 'RFI-2026-0412',
    packageName: 'NH-44 Pkg 3',
    projectName: 'NH-44 Four-Laning & Bypass Corridor',
    layer: 'Bituminous Concrete (BC)',
    layerShort: 'BC',
    startChainage: '2+000',
    endChainage: '2+500',
    startKm: '2.000 km',
    endKm: '2.500 km',
    lengthMetres: 500,
    submittedDate: '25 Nov 2026',
    updatedDate: '28 Nov 2026',
    status: 'Overdue',
    description:
      'Bituminous concrete wearing course laid and compacted across LHS carriageway CH 2+000 to CH 2+500.',
    assignedEngineer: 'Er. R. Kulkarni',
  },
  {
    id: 'RFI-2026-0418',
    packageName: 'NH-44 Pkg 3',
    projectName: 'NH-44 Four-Laning & Bypass Corridor',
    layer: 'Wet Mix Macadam (WMM)',
    layerShort: 'WMM',
    startChainage: '3+000',
    endChainage: '3+500',
    startKm: '3.000 km',
    endKm: '3.500 km',
    lengthMetres: 500,
    submittedDate: '02 Dec 2026',
    updatedDate: '02 Dec 2026',
    status: 'Submitted',
    description:
      'Completed 250 mm compacted Wet Mix Macadam (WMM) layer along LHS carriageway from CH 3+000 to CH 3+500.',
    assignedEngineer: 'Er. R. Kulkarni',
  },
  {
    id: 'RFI-2026-0417',
    packageName: 'NH-44 Pkg 1',
    projectName: 'NH-44 Four-Laning & Bypass Corridor',
    layer: 'Wet Mix Macadam (WMM)',
    layerShort: 'WMM',
    startChainage: '4+150',
    endChainage: '4+600',
    startKm: '4.150 km',
    endKm: '4.600 km',
    lengthMetres: 450,
    submittedDate: '01 Dec 2026',
    updatedDate: '02 Dec 2026',
    status: 'Approved',
    description:
      'Wet Mix Macadam base course finished to camber tolerance and checked for field dry density.',
    assignedEngineer: 'Er. R. Kulkarni',
  },
  {
    id: 'RFI-2026-0416',
    packageName: 'NH-44 Pkg 2',
    projectName: 'NH-44 Four-Laning & Bypass Corridor',
    layer: 'Granular Sub-base (GSB)',
    layerShort: 'GSB',
    startChainage: '7+800',
    endChainage: '8+150',
    startKm: '7.800 km',
    endKm: '8.150 km',
    lengthMetres: 350,
    submittedDate: '30 Nov 2026',
    updatedDate: '01 Dec 2026',
    status: 'Rejected',
    description:
      'Granular Sub-base (GSB) drainage layer rolled and prepared for density and gradation check.',
    assignedEngineer: 'Er. M. Deshmukh',
  },
  {
    id: 'RFI-2026-0415',
    packageName: 'NH-44 Pkg 1',
    projectName: 'NH-44 Four-Laning & Bypass Corridor',
    layer: 'Dense Bituminous Macadam (DBM)',
    layerShort: 'DBM',
    startChainage: '1+200',
    endChainage: '1+800',
    startKm: '1.200 km',
    endKm: '1.800 km',
    lengthMetres: 600,
    submittedDate: '29 Nov 2026',
    updatedDate: '30 Nov 2026',
    status: 'Inspected',
    description:
      'Dense Bituminous Macadam binder course laid with 60 mm compacted thickness.',
    assignedEngineer: 'Er. R. Kulkarni',
  },
  {
    id: 'RFI-2026-0419',
    packageName: 'NH-44 Pkg 2',
    projectName: 'NH-44 Four-Laning & Bypass Corridor',
    layer: 'Subgrade',
    layerShort: 'Subgrade',
    startChainage: '9+000',
    endChainage: '9+250',
    startKm: '9.000 km',
    endKm: '9.250 km',
    lengthMetres: 250,
    submittedDate: '—',
    updatedDate: '02 Dec 2026',
    status: 'Draft',
    description: 'Subgrade preparation completed and ready for inspection.',
    assignedEngineer: 'Er. R. Kulkarni',
  },
];
