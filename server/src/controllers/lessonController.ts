import { Request, Response } from "express";
import mongoose from "mongoose";
import * as lessonService from "../services/lessonService.js";
import { Lesson } from "../models/lessons.js";
import { User } from "../models/user.js";
import { sendError } from "../utils/appError.js";

/**
 * Fields a trainer may set when creating or updating a lesson.
 * The coach and the enrolled students are never taken from the request body.
 */
const LESSON_FIELDS = [
  "title",
  "description",
  "date",
  "startTime",
  "endTime",
  "type",
  "branchId",
  "maxParticipants",
] as const;

export const pickLessonFields = (body: Record<string, unknown> = {}) => {
  const picked: Record<string, unknown> = {};
  for (const field of LESSON_FIELDS) {
    if (body[field] !== undefined) picked[field] = body[field];
  }
  return picked;
};

/**
 * Only trainers and admins may see who is enrolled in a lesson.
 * Everyone else (guests and regular users) gets the student ids only,
 * which is enough to show the participant count and "am I enrolled".
 */
export const canSeeStudentDetails = (req: Request) =>
  req.user?.role === "admin" || req.user?.role === "trainer";

export const hideStudentDetails = (lesson: any) => ({
  ...lesson,
  students: (lesson.students || []).map((s: any) => ({ _id: String(s?._id ?? s) })),
});

/**
 * Check whether the given user is the coach of the lesson.
 * Returns null if the lesson does not exist.
 */
const isLessonOwner = async (lessonId: string, userId?: string): Promise<boolean | null> => {
  if (!mongoose.Types.ObjectId.isValid(lessonId)) return null;
  const lesson = await Lesson.findById(lessonId).select("coachId");
  if (!lesson) return null;
  return !!userId && lesson.coachId.toString() === userId;
};

/**
 * Get all lessons
 */
export const getLessons = async (req: Request, res: Response) => {
  try {
    const lessons = (await lessonService.getAllLessons()) || [];
    res.status(200).json(canSeeStudentDetails(req) ? lessons : lessons.map(hideStudentDetails));
  } catch (error) {
    sendError(res, error, "Error fetching lessons");
  }
};

/**
 * Get a single lesson by ID
 */
export const getLesson = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!id) {
      return res.status(400).json({ message: "Lesson ID is required" });
    }
    const lesson = await lessonService.getLessonById(id);
    if (!lesson) {
      return res.status(404).json({ message: "Lesson not found" });
    }
    res.status(200).json(canSeeStudentDetails(req) ? lesson : hideStudentDetails(lesson));
  } catch (error) {
    sendError(res, error, "Error fetching lesson");
  }
};

/**
 * Create a new lesson
 * The coach is always the authenticated trainer
 */
export const createLessonController = async (req: Request, res: Response) => {
  try {
    const coach = req.user?.id ? await User.findById(req.user.id).select("name") : null;
    if (!coach) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const newLesson = await lessonService.createLesson({
      ...pickLessonFields(req.body),
      coachId: coach._id,
      coachName: coach.name,
    });
    res.status(201).json(newLesson);
  } catch (error) {
    sendError(res, error, "Error creating lesson");
  }
};

/**
 * Update an existing lesson
 */
export const updateLessonController = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!id) {
      return res.status(400).json({ message: "Lesson ID is required" });
    }
    const owner = await isLessonOwner(id, req.user?.id);
    if (owner === null) return res.status(404).json({ message: "Lesson not found" });
    if (!owner) return res.status(403).json({ message: "You can only edit your own lessons" });

    const updatedLesson = await lessonService.updateLesson(id, pickLessonFields(req.body));
    if (!updatedLesson) {
      return res.status(404).json({ message: "Lesson not found" });
    }
    res.status(200).json(updatedLesson);
  } catch (error) {
    sendError(res, error, "Error updating lesson");
  }
};

/**
 * Delete a lesson
 */
export const deleteLessonController = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!id) {
      return res.status(400).json({ message: "Lesson ID is required" });
    }
    const owner = await isLessonOwner(id, req.user?.id);
    if (owner === null) return res.status(404).json({ message: "Lesson not found" });
    if (!owner) return res.status(403).json({ message: "You can only delete your own lessons" });

    const deletedLesson = await lessonService.deleteLesson(id);
    if (!deletedLesson) {
      return res.status(404).json({ message: "Lesson not found" });
    }
    res.status(200).json({ message: "Lesson deleted successfully" });
  } catch (error) {
    sendError(res, error, "Error deleting lesson");
  }
};
