import { User, IUser, LANGUAGES, ROLES } from "../models/user.js";
import { Lesson } from "../models/lessons.js";
import { Branch } from "../models/branch.js";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { AppError } from "../utils/appError.js";
import {
  normalizeEmail,
  validateName,
  validateEmail,
  validatePassword,
  getLessonStart,
} from "../utils/validation.js";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: IUser["role"];
  preferredLanguage?: string;
  isPaid?: boolean;
};

/**
 * Convert IUser to AuthUser format
 */
const toAuthUser = (user: IUser): AuthUser => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  preferredLanguage: user.preferredLanguage || "en",
  isPaid: !!user.isPaid,
});

/**
 * Throw 409 if another user already uses this email
 */
const assertEmailFree = async (email: string, exceptUserId?: string) => {
  const existing = await User.findOne({ email }).select("_id");
  if (existing && existing._id.toString() !== exceptUserId) {
    throw new AppError("Email already registered", 409);
  }
};

/* ---------- Users ---------- */

/**
 * Register a new user
 * Validates the input, checks for existing email and returns AuthUser format
 */
export const registerUser = async (data: {
  name: unknown;
  email: unknown;
  password: unknown;
  role?: IUser["role"];
}): Promise<AuthUser> => {
  const name = validateName(data.name);
  const email = validateEmail(data.email);
  const password = validatePassword(data.password);
  await assertEmailFree(email);

  const user = new User({
    name,
    email,
    role: data.role || "user",
    password: await bcrypt.hash(password, 10),
    registrationDate: new Date(),
  });

  await user.save();
  return toAuthUser(user);
};

/**
 * Get all users with populated lessons
 */
export const getAllUsers = async (): Promise<IUser[]> => {
  return await User.find().populate({
    path: "lessons",
    select: "title name date startTime endTime time type coachName coachId branchId",
    populate: [
      { path: "coachId", select: "name email" },
      { path: "branchId", select: "name address phone" },
    ],
  });
};

/**
 * Get user by ID with populated lessons
 */
export const getUserById = async (id: string): Promise<IUser | null> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  return await User.findById(id).populate({
    path: "lessons",
    select: "title name date startTime endTime time type coachName coachId branchId",
    populate: [
      { path: "coachId", select: "name email" },
      { path: "branchId", select: "name address phone" },
    ],
  });
};

/**
 * Update a user's name, email and/or password (used by admins)
 * Only these fields can be changed here; role, payment and language have their own endpoints
 */
export const updateUser = async (
  id: string,
  updates: { name?: unknown; email?: unknown; password?: unknown }
): Promise<IUser | null> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;

  const set: Record<string, unknown> = {};
  if (updates.name !== undefined) set.name = validateName(updates.name);
  if (updates.email !== undefined) {
    set.email = validateEmail(updates.email);
    await assertEmailFree(set.email as string, id);
  }
  if (updates.password !== undefined && updates.password !== "") {
    set.password = await bcrypt.hash(validatePassword(updates.password), 10);
  }

  return await User.findByIdAndUpdate(id, { $set: set }, { new: true, runValidators: true });
};

/**
 * Update the logged-in user's own profile
 * Changing the password requires the current password
 */
export const updateOwnProfile = async (
  id: string,
  data: { name?: unknown; email?: unknown; currentPassword?: unknown; newPassword?: unknown }
): Promise<AuthUser | null> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;

  if (data.newPassword) {
    const user = await User.findById(id).select("+password");
    if (!user) return null;
    const isMatch =
      typeof data.currentPassword === "string" &&
      (await bcrypt.compare(data.currentPassword, user.password));
    if (!isMatch) throw new AppError("Current password is incorrect", 400);
  }

  const updated = await updateUser(id, {
    name: data.name,
    email: data.email,
    password: data.newPassword,
  });
  return updated ? toAuthUser(updated) : null;
};

/**
 * Set user role
 */
export const setUserRole = async (
  id: string,
  role: unknown
): Promise<IUser | null> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  if (!ROLES.includes(role as IUser["role"])) throw new AppError("Invalid role", 400);
  return User.findByIdAndUpdate(id, { role }, { new: true, runValidators: true });
};

/**
 * Mark a user as paid / not paid (admin only)
 */
export const setUserPaid = async (
  id: string,
  isPaid: unknown
): Promise<IUser | null> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  if (typeof isPaid !== "boolean") throw new AppError("isPaid must be true or false", 400);
  return User.findByIdAndUpdate(id, { isPaid }, { new: true });
};

/**
 * Set user preferred language
 */
export const setUserLanguage = async (
  id: string,
  language: unknown
): Promise<IUser | null> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  if (!LANGUAGES.includes(language as (typeof LANGUAGES)[number])) {
    throw new AppError("Unsupported language", 400);
  }
  return User.findByIdAndUpdate(id, { preferredLanguage: language }, { new: true, runValidators: true });
};

/**
 * Delete a user
 * - Deletes every lesson the user coaches, and removes those lessons
 *   from enrolled users and from their branches
 * - Removes the user from every lesson they are enrolled in
 */
export const deleteUser = async (id: string): Promise<IUser | null> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;

  const user = await User.findById(id);
  if (!user) return null;

  // Checked for every role, not only "trainer": a user whose role was changed
  // may still be the coach of lessons
  const coachedLessons = await Lesson.find({ coachId: id }).select("_id");
  const lessonIds = coachedLessons.map((l) => l._id);
  if (lessonIds.length > 0) {
    await User.updateMany(
      { lessons: { $in: lessonIds } },
      { $pull: { lessons: { $in: lessonIds } } }
    );
    await Branch.updateMany(
      { lessons: { $in: lessonIds } },
      { $pull: { lessons: { $in: lessonIds } } }
    );
    await Lesson.deleteMany({ _id: { $in: lessonIds } });
  }

  // Remove the user from the lessons they are enrolled in
  await Lesson.updateMany(
    { students: user._id },
    { $pull: { students: user._id } }
  );

  return await User.findByIdAndDelete(id);
};

/**
 * Authenticate user with email and password
 * Returns AuthUser format or throws AppError
 */
export const authenticateUser = async (
  email: string,
  password: string
): Promise<AuthUser> => {
  const normalizedEmail = normalizeEmail(email);
  const user = await User.findOne({ email: normalizedEmail }).select("+password");
  if (!user) throw new AppError("Invalid email or password", 401);

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) throw new AppError("Invalid email or password", 401);

  return toAuthUser(user);
};

/* ---------- Lesson registration ---------- */

/**
 * Register a user for a lesson
 * - The lesson must not have started yet
 * - The capacity check and the registration happen in one atomic update,
 *   so two users can never take the last place at the same time
 */
export const addLessonToUser = async (
  userId: string,
  lessonId: string
): Promise<IUser | null> => {
  if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(lessonId)) {
    throw new AppError("Invalid lesson ID", 400);
  }

  const lesson = await Lesson.findById(lessonId).select("date startTime students");
  if (!lesson) throw new AppError("Lesson not found", 404);
  if (getLessonStart(lesson) < new Date()) {
    throw new AppError("This lesson has already started", 400);
  }

  const studentId = new mongoose.Types.ObjectId(userId);
  const alreadyEnrolled = (lesson.students || []).some((s) => s.equals(studentId));

  if (!alreadyEnrolled) {
    const updatedLesson = await Lesson.findOneAndUpdate(
      {
        _id: lesson._id,
        students: { $ne: studentId },
        $or: [
          { maxParticipants: null }, // no limit
          { $expr: { $lt: [{ $size: { $ifNull: ["$students", []] } }, "$maxParticipants"] } },
        ],
      },
      { $addToSet: { students: studentId } },
      { new: true }
    );

    if (!updatedLesson) {
      // Either the lesson is full, or this user was registered by a parallel request
      const enrolledMeanwhile = await Lesson.exists({ _id: lesson._id, students: studentId });
      if (!enrolledMeanwhile) throw new AppError("Lesson capacity is full", 400);
    }
  }

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $addToSet: { lessons: lesson._id } },
    { new: true }
  );
  if (!updatedUser) {
    // The user no longer exists - undo the registration
    await Lesson.updateOne({ _id: lesson._id }, { $pull: { students: studentId } });
  }

  return updatedUser;
};

/**
 * Remove a lesson from user's enrolled lessons
 * Also removes user from lesson's students array
 */
export const removeLessonFromUser = async (
  userId: string,
  lessonId: string
): Promise<IUser | null> => {
  if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(lessonId)) {
    throw new AppError("Invalid lesson ID", 400);
  }

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $pull: { lessons: lessonId } },
    { new: true }
  );

  if (updatedUser) {
    await Lesson.findByIdAndUpdate(
      lessonId,
      { $pull: { students: userId } },
      { new: true }
    );
  }

  return updatedUser;
};
