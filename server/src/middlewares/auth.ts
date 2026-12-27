import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { verifyToken } from '../services/jwtService.js';
import { User, IUser } from '../models/user.js';

type Role = IUser['role'];

/**
 * Finds the user's current role in the database, or null if the user no longer exists.
 * The token also holds a role, but that is the role at login time: an admin may have
 * changed it (or deleted the user) since then, so the database is the source of truth.
 */
export type RoleLookup = (userId: string) => Promise<Role | null>;

const findCurrentRole: RoleLookup = async (userId) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) return null;
  const user = await User.findById(userId).select('role').lean();
  return user?.role ?? null;
};

const getBearerToken = (req: Request) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return undefined;
  return authHeader.split(' ')[1] || undefined;
};

/**
 * Builds the authentication middleware.
 * Verifies the JWT from the Authorization header, then attaches the user
 * with their current role from the database.
 * The role lookup can be replaced in tests.
 */
export const createAuthenticate =
  (lookupRole: RoleLookup = findCurrentRole) =>
  async (req: Request, res: Response, next: NextFunction) => {
    const token = getBearerToken(req);
    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }

    let role: Role | null;
    try {
      role = await lookupRole(decoded.userId);
    } catch (error) {
      console.error('Authentication lookup failed:', error);
      return res.status(500).json({ message: 'Authentication failed' });
    }
    if (!role) {
      return res.status(401).json({ message: 'User no longer exists' });
    }

    req.user = { id: decoded.userId, role };
    next();
  };

/**
 * Builds the optional authentication middleware.
 * Attaches the user (with their current role) when a valid token of an existing
 * user is sent, but lets the request continue as a guest otherwise (for public routes)
 */
export const createOptionalAuthenticate =
  (lookupRole: RoleLookup = findCurrentRole) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    const token = getBearerToken(req);
    const decoded = token ? verifyToken(token) : null;
    if (decoded) {
      try {
        const role = await lookupRole(decoded.userId);
        if (role) req.user = { id: decoded.userId, role };
      } catch (error) {
        // Continue as a guest: that only gives fewer permissions
        console.error('Optional authentication lookup failed:', error);
      }
    }
    next();
  };

export const authenticate = createAuthenticate();
export const optionalAuthenticate = createOptionalAuthenticate();
