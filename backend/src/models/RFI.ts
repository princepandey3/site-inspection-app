import mongoose, { Schema, Document, Types } from 'mongoose';

export type RFIStatus = 'Draft' | 'Submitted' | 'Inspected' | 'Approved' | 'Rejected';

export interface IRFIContractorPhoto {
  clientPhotoId: string;
  filename: string;
  url: string;
  caption?: string;
  chainageTag?: string;
  sizeBytes?: number;
  uploadedAt: Date;
}

export interface IRFI extends Document {
  rfiCode: string;
  projectName: string;
  packageName: string;
  contractorId: Types.ObjectId;
  contractorName: string;
  contractorCode: string;
  assignedEngineerId?: Types.ObjectId;
  assignedEngineerName?: string;
  chainageFrom: string;
  chainageTo: string;
  lengthMetres: number;
  layer: string;
  description: string;
  remarks?: string;
  status: RFIStatus;
  version: number;
  lockedForContractorEdit: boolean;
  resubmissionCount: number;
  closedPermanently: boolean;
  targetLat: number;
  targetLng: number;
  contractorPhotos: IRFIContractorPhoto[];
  submittedAt?: Date;
  inspectedAt?: Date;
  decisionAt?: Date;
  deadlineAt?: Date;
  activeInspectionId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ContractorPhotoSchema = new Schema<IRFIContractorPhoto>(
  {
    clientPhotoId: { type: String, required: true },
    filename: { type: String, required: true },
    url: { type: String, required: true },
    caption: { type: String },
    chainageTag: { type: String },
    sizeBytes: { type: Number },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const RFISchema = new Schema<IRFI>(
  {
    rfiCode: { type: String, required: true, unique: true, index: true },
    projectName: { type: String, required: true },
    packageName: { type: String, required: true },
    contractorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contractorName: { type: String, required: true },
    contractorCode: { type: String, required: true },
    assignedEngineerId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedEngineerName: { type: String },
    chainageFrom: { type: String, required: true },
    chainageTo: { type: String, required: true },
    lengthMetres: { type: Number, required: true, min: 0 },
    layer: { type: String, required: true },
    description: { type: String, required: true },
    remarks: { type: String },
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'Inspected', 'Approved', 'Rejected'],
      default: 'Draft',
      index: true,
    },
    version: { type: Number, default: 1 },
    lockedForContractorEdit: { type: Boolean, default: false },
    resubmissionCount: { type: Number, default: 0 },
    closedPermanently: { type: Boolean, default: false },
    targetLat: { type: Number, default: 28.6139 },
    targetLng: { type: Number, default: 77.209 },
    contractorPhotos: { type: [ContractorPhotoSchema], default: [] },
    submittedAt: { type: Date },
    inspectedAt: { type: Date },
    decisionAt: { type: Date },
    deadlineAt: { type: Date },
    activeInspectionId: { type: Schema.Types.ObjectId, ref: 'Inspection' },
  },
  { timestamps: true }
);

export const RFI = mongoose.model<IRFI>('RFI', RFISchema);
