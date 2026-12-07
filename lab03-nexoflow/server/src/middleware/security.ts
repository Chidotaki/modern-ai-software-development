import type { NextFunction, Request, Response } from 'express';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOGIN_MAX_ATTEMPTS = 10;

const loginAttemptsByKey = new Map<string, number[]>();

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
  const key = `${ip}:${email}`;

  const recent = (loginAttemptsByKey.get(key) ?? []).filter(
    (ts) => now - ts < LOGIN_WINDOW_MS
  );

  if (recent.length >= LOGIN_MAX_ATTEMPTS) {
    loginAttemptsByKey.set(key, recent);
    res.status(429).json({
      error: 'Too many login attempts. Please wait a few minutes and try again.',
    });
    return;
  }

  recent.push(now);
  loginAttemptsByKey.set(key, recent);
  next();
}

export function resetLoginRateLimiter(): void {
  loginAttemptsByKey.clear();
}
