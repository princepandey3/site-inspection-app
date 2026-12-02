import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRole } from '../models/User.js';

export interface AuthUser {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  code: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

const getSecret = () => process.env.JWT_SECRET || 'siteinspect-dev-secret-key';

export function signToken(user: AuthUser): string {
  return jwt.sign(user, getSecret(), { expiresIn: '7d' });
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication token required.' });
    return;
  }

  const token = header.slice(7);
  try {
    const decoded = jwt.verify(token, getSecret()) as AuthUser;
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    next();
  };
}
