import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'contractor' | 'engineer' | 'admin';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  code: string;
  companyName?: string;
  phone?: string;
  address?: string;
  pushToken?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['contractor', 'engineer', 'admin'], required: true },
    code: { type: String, required: true, unique: true },
    companyName: { type: String },
    phone: { type: String },
    address: { type: String },
    pushToken: { type: String },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);
