import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../services/jwtService.js';

/**
 * Authentication middleware
 * Verifies JWT token from Authorization header and attaches user to request
 */
export const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No token provided' });
  }
  
  const token = authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }
  
  const decoded = verifyToken(token);
  
  if (!decoded) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
  
  req.user = { id: decoded.userId, role: decoded.role };
  next();
};

/**
 * Optional authentication middleware
 * Attaches the user to the request when a valid token is sent,
 * but lets the request continue as a guest otherwise (for public routes)
 */
export const optionalAuthenticate = (req: Request, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : undefined;
  const decoded = token ? verifyToken(token) : null;
  if (decoded) {
    req.user = { id: decoded.userId, role: decoded.role };
  }
  next();
};
