import { Request, Response } from "express";
import * as userService from "../services/userService.js";
import { generateToken } from "../services/jwtService.js";
import { sendError } from "../utils/appError.js";

/**
 * Get all users
 */
export const getUsers = async (_req: Request, res: Response) => {
  try {
    const users = await userService.getAllUsers();
    res.status(200).json(users);
  } catch (error) {
    sendError(res, error, "Error fetching users");
  }
};

/**
 * Get user by ID
 * Users can only access their own data, admins can access any user
 */
export const getUser = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "User ID is required" });

    if (req.user && (req.user.id === id || req.user.role === "admin")) {
      const user = await userService.getUserById(id);
      if (!user) return res.status(404).json({ message: "User not found" });
      res.status(200).json(user);
    } else {
      return res.status(403).json({ message: "Forbidden" });
    }
  } catch (error) {
    sendError(res, error, "Error fetching user");
  }
};

/**
 * Get current authenticated user
 * Returns user data in AuthUser format
 */
export const getCurrentUser = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await userService.getUserById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      preferredLanguage: user.preferredLanguage || "en",
      isPaid: !!user.isPaid,
    });
  } catch (error) {
    sendError(res, error, "Error fetching current user");
  }
};

/**
 * Update the logged-in user's own profile (name, email, password)
 */
export const updateMeController = async (req: Request, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const { name, email, currentPassword, newPassword } = req.body;
    const updated = await userService.updateOwnProfile(req.user.id, {
      name,
      email,
      currentPassword,
      newPassword,
    });
    if (!updated) return res.status(404).json({ message: "User not found" });
    res.status(200).json(updated);
  } catch (error) {
    sendError(res, error, "Error updating profile");
  }
};

/**
 * Create a new user (signup)
 * Generates JWT token for auto-login
 * Public signup always creates a regular "user" — roles are changed only by an admin
 */
export const createUserController = async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required" });
    }
    const newUser = await userService.registerUser({ name, email, password, role: "user" });
    const token = generateToken(newUser.id, newUser.role);

    res.status(201).json({
      user: newUser,
      token,
    });
  } catch (error) {
    sendError(res, error, "Error creating user");
  }
};

/**
 * Update user information (admin only)
 * Only name, email and password can be changed here
 */
export const updateUserController = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "User ID is required" });
    const { name, email, password } = req.body;
    const updatedUser = await userService.updateUser(id, { name, email, password });
    if (!updatedUser) return res.status(404).json({ message: "User not found" });
    res.status(200).json(updatedUser);
  } catch (error) {
    sendError(res, error, "Error updating user");
  }
};

/**
 * Delete a user
 */
export const deleteUserController = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "User ID is required" });
    const deletedUser = await userService.deleteUser(id);
    if (!deletedUser) return res.status(404).json({ message: "User not found" });
    res.status(200).json({ message: "User deleted successfully" });
  } catch (error) {
    sendError(res, error, "Error deleting user");
  }
};

/**
 * User login
 * Authenticates user and returns JWT token
 */
export const loginController = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
    const user = await userService.authenticateUser(String(email), String(password));
    const token = generateToken(user.id, user.role);

    res.status(200).json({
      user,
      token,
    });
  } catch (error) {
    sendError(res, error, "Error logging in");
  }
};

/**
 * Add a lesson to user's enrolled lessons
 */
export const addLessonController = async (req: Request, res: Response) => {
  try {
    const { lessonId } = req.body;
    const userId = req.user?.id;

    if (!userId || !lessonId) {
      return res.status(400).json({ message: "User must be authenticated and lessonId is required" });
    }

    const updatedUser = await userService.addLessonToUser(userId, String(lessonId));
    if (!updatedUser) return res.status(404).json({ message: "User not found" });
    res.status(200).json(updatedUser);
  } catch (error) {
    sendError(res, error, "Error adding lesson to user");
  }
};

/**
 * Remove a lesson from user's enrolled lessons
 */
export const removeLessonController = async (req: Request, res: Response) => {
  try {
    const { lessonId } = req.body;
    const userId = req.user?.id;

    if (!userId || !lessonId) {
      return res.status(400).json({ message: "User must be authenticated and lessonId is required" });
    }

    const updatedUser = await userService.removeLessonFromUser(userId, String(lessonId));
    if (!updatedUser) return res.status(404).json({ message: "User not found" });

    res.status(200).json(updatedUser);
  } catch (error) {
    sendError(res, error, "Error removing lesson from user");
  }
};

/**
 * Update user role (admin only)
 */
export const setUserRoleController = async (req: Request, res: Response) => {
  try {
    const { role } = req.body;
    if (!role) return res.status(400).json({ message: "role is required" });
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "User ID is required" });
    const updated = await userService.setUserRole(id, role);
    if (!updated) return res.status(404).json({ message: "User not found" });
    res.status(200).json(updated);
  } catch (error) {
    sendError(res, error, "Error updating role");
  }
};

/**
 * Mark a user as paid / not paid (admin only)
 */
export const setUserPaidController = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "User ID is required" });
    const updated = await userService.setUserPaid(id, req.body?.isPaid);
    if (!updated) return res.status(404).json({ message: "User not found" });
    res.status(200).json(updated);
  } catch (error) {
    sendError(res, error, "Error updating payment status");
  }
};

/**
 * Update user preferred language
 */
export const setUserLanguageController = async (req: Request, res: Response) => {
  try {
    const { language } = req.body;
    if (!language) return res.status(400).json({ message: "language is required" });
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "User ID is required" });
    // Users may change only their own language; admins may change anyone's
    if (!req.user || (req.user.id !== id && req.user.role !== "admin")) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const updated = await userService.setUserLanguage(id, language);
    if (!updated) return res.status(404).json({ message: "User not found" });
    res.status(200).json(updated);
  } catch (error) {
    sendError(res, error, "Error updating language");
  }
};
