import crypto from 'node:crypto';

export function resolveJwtSecret(configured: string | undefined, production: boolean): string {
  const usable = configured && configured.length >= 32 && ![
    'change-me-in-production', 'aethergrid-dev-ephemeral-secret-2026'
  ].includes(configured);
  if (usable) return configured!;
  if (production) {
    throw new Error('JWT_SECRET must be a unique, randomly generated secret of at least 32 characters.');
  }
  return crypto.randomBytes(32).toString('hex');
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padLen = (4 - (input.length % 4)) % 4;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(padded, 'base64').toString('utf-8');
}

export interface JwtPayload {
  uid: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  exp: number;
}

export function createSessionCodec(secret: string) {
  function signJwt(payload: Omit<JwtPayload, 'exp'>, ttlSec = 60 * 60 * 24 * 7): string {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const fullPayload: JwtPayload = {
      ...payload,
      exp: Math.floor(Date.now() / 1000) + ttlSec,
    };
    const body = base64UrlEncode(JSON.stringify(fullPayload));
    const sig = crypto
      .createHmac('sha256', secret)
      .update(`${header}.${body}`)
      .digest();
    return `${header}.${body}.${base64UrlEncode(sig)}`;
  }

  function verifyLocalJwt(token: string): JwtPayload | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const [header, body, sig] = parts;
      const expectedSig = base64UrlEncode(
        crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest()
      );
      const sigBuf = Buffer.from(sig);
      const expectedBuf = Buffer.from(expectedSig);
      if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return null;
      }
      const decoded = JSON.parse(base64UrlDecode(body)) as JwtPayload;
      if (
        !Number.isInteger(decoded.exp) || decoded.exp <= Math.floor(Date.now() / 1000) ||
        typeof decoded.uid !== 'string' || !decoded.uid ||
        typeof decoded.email !== 'string' || typeof decoded.displayName !== 'string' ||
        (decoded.role !== 'user' && decoded.role !== 'admin')
      ) {
        return null;
      }
      return decoded;
    } catch {
      return null;
    }
  }

  return { signJwt, verifyLocalJwt };
}
