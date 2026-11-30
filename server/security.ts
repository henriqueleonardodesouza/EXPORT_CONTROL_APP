import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  ADMIN_ROLE,
  LOGIN_LOCKOUT_MS,
  LOGIN_MAX_ATTEMPTS,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  clampString,
} from './config.ts';
import { db, findUserById, getMeta, listUsers, setMeta } from './database.ts';
import type { AuthenticatedRequest, PublicUser, StoredUser } from './types.ts';

function getOrCreateSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;
  const existing = getMeta('session_secret');
  if (existing) return existing;
  const generated = crypto.randomBytes(32).toString('hex');
  setMeta('session_secret', generated);
  return generated;
}

const SESSION_SECRET = getOrCreateSessionSecret();

export const sseClients = new Set<Response>();

export function broadcastSse(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  sseClients.forEach((client) => {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  });
}

export function isComexAdmin(user?: StoredUser | null): boolean {
  return Boolean(
    user?.role && user.role.trim().toLowerCase() === ADMIN_ROLE.toLowerCase()
  );
}

export function hashPassword(
  password: string,
  existingSalt?: string
): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyScryptPassword(
  password: string,
  storedHash?: string,
  storedSalt?: string
): boolean {
  if (!storedHash || !storedSalt) return false;
  try {
    const derived = crypto.scryptSync(password, storedSalt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function toPublicUser(u: StoredUser): PublicUser {
  const isEnvAdmin =
    u.id === 'user-henrique' && Boolean(process.env.ADMIN_PASSCODE?.trim());
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    avatarBg: u.avatarBg || 'bg-yellow-400',
    avatarUrl: u.avatarUrl,
    hasPassword: Boolean((u.passwordHash && u.passwordSalt) || isEnvAdmin),
  };
}

export function signSessionToken(userId: string): string {
  const payload = {
    uid: userId,
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string
): { uid: string; exp: number } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  if (!timingSafeCompareStrings(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as { uid?: string; exp?: number };
    if (!decoded.uid || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return { uid: decoded.uid, exp: decoded.exp };
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const result: Record<string, string> = {};
  if (!header) return result;
  header.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  });
  return result;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string' && xfProto.toLowerCase().includes('https')) {
    return true;
  }
  return false;
}

export function setSessionCookie(
  req: Request,
  res: Response,
  token: string
): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function hasAdminCredentialsConfigured(): boolean {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return true;
  }
  if (getMeta('admin_bootstrap_done') === 'true') return true;
  return listUsers().some(
    (u) => isComexAdmin(u) && Boolean(u.passwordHash && u.passwordSalt)
  );
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let method: 'bearer' | 'cookie' | null = null;

  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
    method = 'bearer';
  } else {
    const cookies = parseCookies(req);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
      method = 'cookie';
    }
  }

  if (!token || !method) {
    res.status(401).json({ error: 'Sessão não autenticada.' });
    return;
  }

  if (
    method === 'cookie' &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
  ) {
    const xReq = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const host = req.headers.host;
    const originMatchesHost =
      typeof origin === 'string' &&
      typeof host === 'string' &&
      (() => {
        try {
          return new URL(origin).host === host;
        } catch {
          return false;
        }
      })();
    if (xReq !== 'EXPORT_FLOW' && !originMatchesHost) {
      res.status(403).json({ error: 'Validação CSRF recusada.' });
      return;
    }
  }

  const parsed = verifySessionToken(token);
  if (!parsed) {
    res.status(401).json({ error: 'Sessão expirada ou inválida.' });
    return;
  }

  const user = findUserById(parsed.uid);
  if (!user) {
    res.status(401).json({ error: 'Usuário da sessão não encontrado.' });
    return;
  }

  req.authUser = user;
  req.authMethod = method;
  next();
}

export function getClientIp(req: Request): string {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  return clampString(String(ip), 80);
}

export function checkLoginLockout(
  keys: Array<{ key: string; maxAttempts: number }>
): { locked: boolean; retryAfterSeconds: number } {
  const nowMs = Date.now();
  let maxRetrySec = 0;

  for (const { key } of keys) {
    const row = db
      .prepare('SELECT locked_until FROM login_attempts WHERE attempt_key = ?')
      .get(key) as { locked_until?: string | null } | undefined;
    if (row?.locked_until) {
      const lockedUntilMs = Date.parse(row.locked_until);
      if (Number.isFinite(lockedUntilMs) && lockedUntilMs > nowMs) {
        const sec = Math.ceil((lockedUntilMs - nowMs) / 1000);
        if (sec > maxRetrySec) maxRetrySec = sec;
      }
    }
  }

  return { locked: maxRetrySec > 0, retryAfterSeconds: maxRetrySec };
}

export function recordLoginFailure(
  keys: Array<{ key: string; maxAttempts: number }>
): { locked: boolean; retryAfterSeconds: number; remainingAttempts: number } {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  let isLocked = false;
  let maxRetrySec = 0;
  let minRemaining = LOGIN_MAX_ATTEMPTS;

  for (const { key, maxAttempts } of keys) {
    const row = db
      .prepare('SELECT failures, locked_until FROM login_attempts WHERE attempt_key = ?')
      .get(key) as { failures?: number; locked_until?: string | null } | undefined;

    const prevLockedMs = row?.locked_until ? Date.parse(row.locked_until) : 0;
    const lockExpired = Boolean(row?.locked_until && prevLockedMs <= nowMs);
    const nextFailures = lockExpired ? 1 : (row?.failures || 0) + 1;

    let lockedUntil: string | null = null;
    if (nextFailures >= maxAttempts) {
      const untilMs = nowMs + LOGIN_LOCKOUT_MS;
      lockedUntil = new Date(untilMs).toISOString();
      isLocked = true;
      maxRetrySec = Math.max(maxRetrySec, Math.ceil(LOGIN_LOCKOUT_MS / 1000));
      minRemaining = 0;
    } else {
      minRemaining = Math.min(minRemaining, Math.max(0, maxAttempts - nextFailures));
    }

    db.prepare(
      `INSERT INTO login_attempts (attempt_key, failures, locked_until, last_attempt_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(attempt_key) DO UPDATE SET
         failures = excluded.failures,
         locked_until = excluded.locked_until,
         last_attempt_at = excluded.last_attempt_at`
    ).run(key, nextFailures, lockedUntil, nowIso);
  }

  return {
    locked: isLocked,
    retryAfterSeconds: maxRetrySec,
    remainingAttempts: minRemaining,
  };
}

export function clearLoginAttempts(keys: string[]): void {
  const stmt = db.prepare('DELETE FROM login_attempts WHERE attempt_key = ?');
  for (const k of keys) {
    stmt.run(k);
  }
}
