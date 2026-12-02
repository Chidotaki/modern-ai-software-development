import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    res.status(400).json({ error: firstIssue?.message ?? 'Invalid request data' });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Malformed JSON request body' });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({ error: 'A record with this unique identifier or code already exists' });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({ error: 'Referenced parent or project record does not exist' });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({ error: 'Requested record not found' });
      return;
    }
    res.status(400).json({ error: 'Database request failed' });
    return;
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json({ error: 'Invalid database query data' });
    return;
  }

  console.error('Unexpected server error:', err);
  res.status(500).json({ error: 'Internal server error' });
}
