import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import {
  clearSessionCookie,
  generateSessionToken,
  getSessionTokenFromRequest,
  hashPassword,
  hashSessionToken,
  SESSION_TTL_MS,
  setSessionCookie,
  verifyPassword,
} from '../lib/auth.js';
import { requireAuth } from '../middleware/auth.js';
import { loginRateLimiter, registerRateLimiter } from '../middleware/security.js';
import { AppError } from '../middleware/errorHandler.js';

const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be 80 characters or fewer'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .max(120, 'Email must be 120 characters or fewer'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or fewer'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
    .max(128),
});

export const authRouter = Router();

authRouter.post(
  '/register',
  registerRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: parsed.email } });
    if (existing) {
      throw new AppError(409, 'An account with this email already exists');
    }

    const passwordHash = await hashPassword(parsed.password);
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: parsed.name,
          email: parsed.email,
          passwordHash,
        },
        select: { id: true, email: true, name: true },
      });

      await tx.session.create({
        data: {
          tokenHash,
          userId: created.id,
          expiresAt,
        },
      });

      return created;
    });

    setSessionCookie(res, token);
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  '/login',
  loginRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = loginSchema.parse(req.body);
      const user = await prisma.user.findUnique({ where: { email: parsed.email } });

      if (!user) {
        throw new AppError(401, 'Invalid email or password');
      }

      const valid = await verifyPassword(parsed.password, user.passwordHash);
      if (!valid) {
        throw new AppError(401, 'Invalid email or password');
      }

      const token = generateSessionToken();
      const tokenHash = hashSessionToken(token);
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

      await prisma.session.create({
        data: {
          tokenHash,
          userId: user.id,
          expiresAt,
        },
      });

      setSessionCookie(res, token);
      res.json({
        user: { id: user.id, email: user.email, name: user.name },
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = getSessionTokenFromRequest(req);
    if (token) {
      const tokenHash = hashSessionToken(token);
      await prisma.session.deleteMany({ where: { tokenHash } });
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, (req: Request, res: Response) => {
  res.json({ user: req.authUser });
});
