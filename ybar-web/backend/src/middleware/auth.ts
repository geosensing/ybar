import { CookieOptions, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import db from '../db';

function signingKey(): string {
  const key = process.env.JWT_SECRET;
  if (!key || Buffer.byteLength(key) < 32 || key === 'your-secret-key-change-in-production') {
    throw new Error('Set JWT_SECRET to a random secret of at least 32 bytes.');
  }
  return key;
}

const secret = signingKey();
export const cookieName = 'ybar_session';
export const sessionOptions: CookieOptions = {
  httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/api',
};

type Identity = { id: number; email: string; role: string };
export interface AuthRequest extends Request { user?: Identity }

export function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  const cookie = req.headers.cookie?.split(/;\s*/).find(c => c.startsWith(cookieName + '='));
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1] ?? cookie?.slice(cookieName.length + 1);
  if (!token) return res.status(401).json({ error: 'Access token required' });

  try {
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (typeof claims === 'string') return res.sendStatus(401);
    const user = db.prepare('SELECT id, email, role, session_version FROM users WHERE id = ?').get(claims.id) as
      (Identity & { session_version: number }) | undefined;
    if (!user || user.session_version !== claims.version) return res.sendStatus(401);
    req.user = { id: user.id, email: user.email, role: user.role };
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  next();
}

export function requireRole(role: string) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.sendStatus(401);
    if (req.user.role !== role) return res.status(403).json({ error: 'Insufficient permissions' });
    next();
  };
}

export function generateToken(user: Identity, version = 0): string {
  return jwt.sign({ id: user.id, version }, secret, { algorithm: 'HS256', expiresIn: '1d' });
}
