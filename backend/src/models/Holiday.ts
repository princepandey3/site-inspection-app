import mongoose, { Schema, Document } from 'mongoose';

export interface IHoliday extends Document {
  date: string; // YYYY-MM-DD
  name: string;
}

const HolidaySchema = new Schema<IHoliday>({
  date: { type: String, required: true, unique: true },
  name: { type: String, required: true },
});

export const Holiday = mongoose.model<IHoliday>('Holiday', HolidaySchema);
