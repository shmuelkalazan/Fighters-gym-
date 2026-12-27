import mongoose, { Document, Schema } from "mongoose";

export interface ILesson extends Document {
  title: string;
  description?: string;
  coachName: string;
  coachId: mongoose.Types.ObjectId;
  branchId: mongoose.Types.ObjectId;
  date: Date;
  startTime: string;
  endTime?: string;
  type?: string;
  students?: mongoose.Types.ObjectId[];
  maxParticipants?: number;
}

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const LessonSchema: Schema = new Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String },
  coachName: { type: String, required: true },
  coachId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true },
  date: { type: Date, required: true },
  startTime: { type: String, required: true, match: [TIME_REGEX, "Start time must be in HH:mm format"] },
  endTime: { type: String, match: [TIME_REGEX, "End time must be in HH:mm format"] },
  type: { type: String },
  students: [{ type: Schema.Types.ObjectId, ref: "User" }],
  maxParticipants: {
    type: Number,
    min: [1, "Max participants must be at least 1"],
    validate: { validator: Number.isInteger, message: "Max participants must be a whole number" },
  },
});

export const Lesson = mongoose.model<ILesson>("Lesson", LessonSchema);
