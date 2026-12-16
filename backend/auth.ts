import 'dotenv/config';
import crypto from 'crypto';
import { createSessionCodec, resolveJwtSecret } from './session.ts';
import { dbStore } from './store.ts';
import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

if (!getApps().length && firebaseConfig?.projectId) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const adminAuth = getApps().length ? getAuth() : null;

export const { signJwt, verifyLocalJwt } = createSessionCodec(resolveJwtSecret(
  process.env.JWT_SECRET, process.env.NODE_ENV === 'production'
));
const ADMIN_EMAILS = new Set(['whitesangjr07@gmail.com']);

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  provider: 'firebase' | 'local';
}

export interface AuthRequest extends Request {
  authUser?: AuthUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

export async function resolveAuthToken(token: string): Promise<AuthUser | null> {
  const local = verifyLocalJwt(token);
  if (local) {
    const account = dbStore.findUserByUid(local.uid);
    if (!account || account.email.toLowerCase() !== local.email.toLowerCase()) return null;
    return {
      uid: account.uid,
      email: account.email,
      displayName: account.displayName,
      // Self-registered local accounts cannot claim administrator privileges.
      role: 'user',
      provider: 'local',
    };
  }

  if (adminAuth) {
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const email = decoded.email || '';
      return {
        uid: decoded.uid,
        email,
        displayName: decoded.name || email.split('@')[0] || 'User',
        role: decoded.email_verified === true && ADMIN_EMAILS.has(email.toLowerCase()) ? 'admin' : 'user',
        provider: 'firebase',
      };
    } catch {
      return null;
    }
  }

  return null;
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const user = await resolveAuthToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
    return;
  }
  req.authUser = user;
  next();
}
