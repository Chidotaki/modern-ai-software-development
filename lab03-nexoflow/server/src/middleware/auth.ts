import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import {
  clearSessionCookie,
  getSessionTokenFromRequest,
  hashSessionToken,
  type AuthUser,
} from '../lib/auth.js';

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = getSessionTokenFromRequest(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const tokenHash = hashSessionToken(token);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: { id: true, email: true, name: true },
        },
      },
    });

    if (!session) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
      clearSessionCookie(res);
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }

    req.authUser = session.user;
    next();
  } catch (err) {
    next(err);
  }
}
