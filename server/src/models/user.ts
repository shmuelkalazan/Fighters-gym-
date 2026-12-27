import mongoose, { Document, Schema } from "mongoose";

export const LANGUAGES = ["en", "he", "ar", "fr", "es"] as const;
export const ROLES = ["user", "trainer", "admin"] as const;
export const MIN_PASSWORD_LENGTH = 6;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  password: string;
  role: (typeof ROLES)[number];
  lessons?: mongoose.Types.ObjectId[];
  preferredLanguage?: string;
  registrationDate?: Date;
  isPaid?: boolean;
}

const UserSchema: Schema = new Schema({
  name: { type: String, required: true, trim: true },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    match: [EMAIL_REGEX, "Invalid email address"],
  },
  password: { type: String, required: true, select: false },
  role: {
    type: String,
    enum: ROLES,
    default: "user",
    required: true,
  },
  preferredLanguage: { type: String, enum: LANGUAGES, default: "en" },
  registrationDate: { type: Date, default: Date.now },
  isPaid: { type: Boolean, default: false },
  lessons: [{ type: Schema.Types.ObjectId, ref: "Lesson" }],
});

UserSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.password;
    return { ...ret, id: ret._id };
  },
});

export const User = mongoose.model<IUser>("User", UserSchema);
