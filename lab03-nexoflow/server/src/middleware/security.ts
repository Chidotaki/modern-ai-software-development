import type { NextFunction, Request, Response } from 'express';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOGIN_MAX_PER_EMAIL = 10;
const LOGIN_MAX_PER_IP = 30;
const REGISTER_MAX_PER_IP = 10;
const MAX_TRACKED_KEYS = 2000;

const loginAttemptsByEmail = new Map<string, number[]>();
const loginAttemptsByIp = new Map<string, number[]>();
const registerAttemptsByIp = new Map<string, number[]>();

function recordAndCheckRateLimit(
  store: Map<string, number[]>,
  key: string,
  maxAttempts: number,
  now: number
): boolean {
  // Bounded cleanup: prune expired keys when approaching cap
  if (store.size >= MAX_TRACKED_KEYS) {
    for (const [k, timestamps] of store.entries()) {
      const active = timestamps.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (active.length === 0) {
        store.delete(k);
      } else {
        store.set(k, active);
      }
    }
    while (store.size >= MAX_TRACKED_KEYS) {
      const oldestKey = store.keys().next().value;
      if (oldestKey === undefined) break;
      store.delete(oldestKey);
    }
  }

  const recent = (store.get(key) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= maxAttempts) {
    store.set(key, recent);
    return false;
  }

  recent.push(now);
  store.set(key, recent);
  return true;
}

export function getAllowedOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN ?? 'http://localhost:5176';
  return raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  next();
}

export function explicitCorsAndCsrf(req: Request, res: Response, next: NextFunction): void {
  const allowedOrigins = getAllowedOrigins();
  const origin = req.headers.origin;

  if (origin) {
    if (!allowedOrigins.includes(origin)) {
      if (req.method === 'OPTIONS' || MUTATING_METHODS.has(req.method)) {
        res.status(403).json({ error: 'Origin not allowed' });
        return;
      }
    } else {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Vary', 'Origin');
    }
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

export function loginRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const email =
    typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

  const emailAllowed = recordAndCheckRateLimit(
    loginAttemptsByEmail,
    `${ip}:${email}`,
    LOGIN_MAX_PER_EMAIL,
    now
  );
  const ipAllowed = recordAndCheckRateLimit(loginAttemptsByIp, ip, LOGIN_MAX_PER_IP, now);

  if (!emailAllowed || !ipAllowed) {
    res.status(429).json({
      error: 'Too many login attempts. Please wait a few minutes and try again.',
    });
    return;
  }

  next();
}

export function registerRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const allowed = recordAndCheckRateLimit(
    registerAttemptsByIp,
    ip,
    REGISTER_MAX_PER_IP,
    now
  );
  if (!allowed) {
    res.status(429).json({
      error: 'Too many registration attempts. Please wait a few minutes and try again.',
    });
    return;
  }
  next();
}

export function resetLoginRateLimiter(): void {
  loginAttemptsByEmail.clear();
  loginAttemptsByIp.clear();
  registerAttemptsByIp.clear();
}
