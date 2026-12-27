import { Request, Response } from "express";
import mongoose from "mongoose";
import * as lessonService from "../services/lessonService.js";
import { Lesson } from "../models/lessons.js";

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
    const lessons = await lessonService.getAllLessons();
    res.status(200).json(lessons || []);
  } catch (error) {
    res.status(500).json({ 
      message: "Error fetching lessons", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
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
    res.status(200).json(lesson);
  } catch (error) {
    res.status(500).json({ message: "Error fetching lesson", error });
  }
};

/**
 * Create a new lesson
 * The coach is always the authenticated trainer
 */
export const createLessonController = async (req: Request, res: Response) => {
  try {
    const lessonData = {
      ...req.body,
      coachId: req.user?.id,
    };
    
    if (!lessonData.coachId) {
      return res.status(400).json({ message: "Coach ID is required" });
    }
    
    const newLesson = await lessonService.createLesson(lessonData);
    res.status(201).json(newLesson);
  } catch (error) {
    res.status(500).json({ message: "Error creating lesson", error });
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

    // The coach and enrolled students cannot be changed through this endpoint
    const { coachId, students, ...updates } = req.body;
    const updatedLesson = await lessonService.updateLesson(id, updates);
    if (!updatedLesson) {
      return res.status(404).json({ message: "Lesson not found" });
    }
    res.status(200).json(updatedLesson);
  } catch (error) {
    res.status(500).json({ message: "Error updating lesson", error });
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
    res.status(500).json({ message: "Error deleting lesson", error });
  }
};
