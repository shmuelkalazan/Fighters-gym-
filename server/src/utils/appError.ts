import { Response } from "express";
import mongoose from "mongoose";

export class AppError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Send an error response without leaking internal error details to the client.
 * - AppError: its own message and status
 * - Mongoose validation / bad id: 400
 * - Duplicate unique key (e.g. email): 409
 * - Anything else: logged on the server, generic message with 500
 */
export const sendError = (res: Response, error: unknown, fallbackMessage: string) => {
  if (error instanceof AppError) {
    return res.status(error.status).json({ message: error.message });
  }
  if (error instanceof mongoose.Error.ValidationError) {
    const message = Object.values(error.errors).map((e) => e.message).join(", ");
    return res.status(400).json({ message: message || "Invalid data" });
  }
  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: `Invalid value for ${error.path}` });
  }
  if ((error as { code?: number })?.code === 11000) {
    return res.status(409).json({ message: "Email already registered" });
  }
  console.error(`${fallbackMessage}:`, error);
  return res.status(500).json({ message: fallbackMessage });
};
