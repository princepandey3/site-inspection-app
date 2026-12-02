import mongoose, { Schema, Document, Types } from 'mongoose';

export type InspectionDecision = 'Approved' | 'Rejected';

export interface IInspectionPhoto {
  clientPhotoId: string;
  filename: string;
  url: string;
  chainageTag?: string;
  label?: string;
  sizeBytes?: number;
  capturedAt?: Date;
  uploadedAt: Date;
}

export interface IInspection extends Document {
  clientInspectionId: string;
  rfiId: Types.ObjectId;
  rfiCode: string;
  inspectorId: Types.ObjectId;
  inspectorName: string;
  rfiVersionAtInspection: number;
  notes: string;
  decision: InspectionDecision;
  rejectionReason?: string;
  gps: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    distanceFromTargetMeters: number;
    outOfBoundsFlag: boolean;
    deviationReason?: string;
  };
  deviceCapturedAt: Date;
  serverReceivedAt: Date;
  clockSuspiciousFlag: boolean;
  clockSkewMinutes: number;
  lateSyncFlag: boolean;
  syncDelayHours: number;
  conflictDetected: boolean;
  conflictResolution?: string;
  photos: IInspectionPhoto[];
  createdAt: Date;
  updatedAt: Date;
}

const InspectionPhotoSchema = new Schema<IInspectionPhoto>(
  {
    clientPhotoId: { type: String, required: true },
    filename: { type: String, required: true },
    url: { type: String, required: true },
    chainageTag: { type: String },
    label: { type: String },
    sizeBytes: { type: Number },
    capturedAt: { type: Date },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const InspectionSchema = new Schema<IInspection>(
  {
    clientInspectionId: { type: String, required: true, unique: true, index: true },
    rfiId: { type: Schema.Types.ObjectId, ref: 'RFI', required: true, index: true },
    rfiCode: { type: String, required: true },
    inspectorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    inspectorName: { type: String, required: true },
    rfiVersionAtInspection: { type: Number, required: true },
    notes: { type: String, default: '' },
    decision: { type: String, enum: ['Approved', 'Rejected'], required: true },
    rejectionReason: { type: String },
    gps: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      accuracyMeters: { type: Number },
      distanceFromTargetMeters: { type: Number, required: true },
      outOfBoundsFlag: { type: Boolean, default: false },
      deviationReason: { type: String },
    },
    deviceCapturedAt: { type: Date, required: true },
    serverReceivedAt: { type: Date, required: true },
    clockSuspiciousFlag: { type: Boolean, default: false },
    clockSkewMinutes: { type: Number, default: 0 },
    lateSyncFlag: { type: Boolean, default: false },
    syncDelayHours: { type: Number, default: 0 },
    conflictDetected: { type: Boolean, default: false },
    conflictResolution: { type: String },
    photos: { type: [InspectionPhotoSchema], default: [] },
  },
  { timestamps: true }
);

export const Inspection = mongoose.model<IInspection>('Inspection', InspectionSchema);
