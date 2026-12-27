import { AppError } from "./appError.js";
import { EMAIL_REGEX, MIN_PASSWORD_LENGTH } from "../models/user.js";

/**
 * Normalize email to lowercase and trim whitespace
 */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const validateName = (name: unknown): string => {
  if (typeof name !== "string" || !name.trim()) {
    throw new AppError("Name is required", 400);
  }
  return name.trim();
};

export const validateEmail = (email: unknown): string => {
  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError("Invalid email address", 400);
  }
  return normalizeEmail(email);
};

export const validatePassword = (password: unknown): string => {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`, 400);
  }
  return password;
};

/**
 * The moment a lesson starts: its date combined with its start time ("HH:mm")
 */
export const getLessonStart = (lesson: { date: Date | string; startTime?: string | undefined }) => {
  const start = new Date(lesson.date);
  const [hours, minutes] = (lesson.startTime || "00:00").split(":").map(Number);
  start.setHours(hours || 0, minutes || 0, 0, 0);
  return start;
};
