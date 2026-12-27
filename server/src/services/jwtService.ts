import jwt from 'jsonwebtoken';
import '../config/env.js';

// Read at call time so the value from .env is always used, whatever the import order
const getSecret = (): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not defined in .env');
  return secret;
};
const getExpiresIn = (): string => process.env.JWT_EXPIRES_IN || '7d';

export interface TokenPayload {
  userId: string;
  role: 'user' | 'trainer' | 'admin';
}

export const generateToken = (userId: string, role: 'user' | 'trainer' | 'admin'): string => {
  const payload = { userId, role };
  const options = { expiresIn: getExpiresIn() };
  return jwt.sign(payload, getSecret(), options as jwt.SignOptions);
};

export const verifyToken = (token: string): TokenPayload | null => {
  try {
    const decoded = jwt.verify(token, getSecret()) as TokenPayload;
    return decoded;
  } catch (error) {
    return null;
  }
};
