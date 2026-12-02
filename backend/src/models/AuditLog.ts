import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAuditLog extends Document {
  entityType: 'RFI' | 'Inspection' | 'Photo' | 'User';
  entityId: string;
  rfiId?: Types.ObjectId;
  rfiCode?: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  field?: string;
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    entityType: { type: String, enum: ['RFI', 'Inspection', 'Photo', 'User'], required: true },
    entityId: { type: String, required: true, index: true },
    rfiId: { type: Schema.Types.ObjectId, ref: 'RFI', index: true },
    rfiCode: { type: String, index: true },
    actorId: { type: String, required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    field: { type: String },
    oldValue: { type: Schema.Types.Mixed },
    newValue: { type: Schema.Types.Mixed },
    metadata: { type: Schema.Types.Mixed },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false }
);

const blockMutation = function (next: (err?: Error) => void) {
  next(new Error('Audit trail is immutable and cannot be modified or deleted.'));
};

AuditLogSchema.pre('updateOne', blockMutation);
AuditLogSchema.pre('updateMany', blockMutation);
AuditLogSchema.pre('findOneAndUpdate', blockMutation);
AuditLogSchema.pre('deleteOne', blockMutation);
AuditLogSchema.pre('deleteMany', blockMutation);
AuditLogSchema.pre('findOneAndDelete', blockMutation);

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
