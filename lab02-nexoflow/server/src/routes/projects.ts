import { Router, type NextFunction, type Request, type Response } from 'express';
import type { Project as PrismaProject } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { DEMO_PROJECTS, type ProjectDto, type ProjectPhaseDto } from '../data/demoProjects.js';

const PROJECT_STATUSES = ['planning', 'active', 'on_hold', 'completed'] as const;
const PROJECT_HEALTHS = ['on_track', 'at_risk', 'off_track'] as const;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const PROJECT_ID_RE = /^[a-zA-Z0-9_-]{2,80}$/;

function isValidCalendarDate(dateStr: string): boolean {
  if (!ISO_DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const dateStringSchema = z
  .string()
  .refine(isValidCalendarDate, 'Date must be a valid YYYY-MM-DD calendar date');

const phaseSchema = z.object({
  id: z.string().trim().min(1, 'Phase id is required').max(80),
  projectId: z.string().trim().min(1, 'Phase projectId is required').max(80),
  name: z.string().trim().min(1, 'Phase name is required').max(120),
  order: z.number().int().min(1, 'Phase order must be a positive integer'),
  color: z.string().regex(HEX_COLOR_RE, 'Phase color must be a #RRGGBB hex value'),
});

const idParamSchema = z
  .string()
  .trim()
  .regex(PROJECT_ID_RE, 'Invalid project ID format');

const createProjectSchema = z
  .object({
    id: z.string().trim().regex(PROJECT_ID_RE, 'Invalid project ID format').optional(),
    code: z
      .string({ required_error: 'Project code is required' })
      .trim()
      .min(1, 'Project code is required')
      .max(20, 'Project code must be 20 characters or fewer'),
    name: z
      .string({ required_error: 'Project name is required' })
      .trim()
      .min(1, 'Project name is required')
      .max(120, 'Project name must be 120 characters or fewer'),
    description: z
      .string()
      .trim()
      .max(1000, 'Description must be 1000 characters or fewer')
      .optional()
      .default(''),
    industry: z
      .string()
      .trim()
      .min(1, 'Industry cannot be empty')
      .max(100)
      .optional()
      .default('Tổng hợp'),
    templateId: z
      .string()
      .trim()
      .min(1, 'Template ID cannot be empty')
      .max(60)
      .optional()
      .default('tpl-blank'),
    status: z.enum(PROJECT_STATUSES).optional().default('active'),
    health: z.enum(PROJECT_HEALTHS).optional().default('on_track'),
    startDate: dateStringSchema,
    endDate: dateStringSchema,
    managerId: z.string().trim().min(1, 'Manager ID is required').max(80),
    memberIds: z
      .array(z.string().trim().min(1, 'Member ID cannot be empty').max(80))
      .min(1, 'At least one project member is required'),
    color: z.string().regex(HEX_COLOR_RE, 'Color must be a #RRGGBB hex value').optional().default('#4f46e5'),
    phases: z.array(phaseSchema).optional().default([]),
    createdAt: z
      .string()
      .trim()
      .min(1, 'createdAt cannot be empty')
      .max(40)
      .optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'Project endDate must be on or after startDate',
    path: ['endDate'],
  });

const updateProjectSchema = z
  .object({
    code: z.string().trim().min(1, 'Project code cannot be empty').max(20).optional(),
    name: z
      .string()
      .trim()
      .min(1, 'Project name cannot be empty')
      .max(120, 'Project name must be 120 characters or fewer')
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, 'Description must be 1000 characters or fewer')
      .optional(),
    industry: z.string().trim().min(1, 'Industry cannot be empty').max(100).optional(),
    templateId: z.string().trim().min(1, 'Template ID cannot be empty').max(60).optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
    health: z.enum(PROJECT_HEALTHS).optional(),
    startDate: dateStringSchema.optional(),
    endDate: dateStringSchema.optional(),
    managerId: z.string().trim().min(1, 'Manager ID cannot be empty').max(80).optional(),
    memberIds: z
      .array(z.string().trim().min(1, 'Member ID cannot be empty').max(80))
      .min(1, 'At least one project member is required')
      .optional(),
    color: z.string().regex(HEX_COLOR_RE, 'Color must be a #RRGGBB hex value').optional(),
    phases: z.array(phaseSchema).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

function serializeProject(row: PrismaProject): ProjectDto {
  let memberIds: string[] = [];
  let phases: ProjectPhaseDto[] = [];
  try {
    memberIds = JSON.parse(row.memberIds) as string[];
  } catch {
    memberIds = [];
  }
  try {
    phases = JSON.parse(row.phases) as ProjectPhaseDto[];
  } catch {
    phases = [];
  }

  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    industry: row.industry,
    templateId: row.templateId,
    status: row.status as ProjectDto['status'],
    health: row.health as ProjectDto['health'],
    startDate: row.startDate,
    endDate: row.endDate,
    managerId: row.managerId,
    memberIds,
    color: row.color,
    phases,
    createdAt: row.createdAt,
  };
}

function parseProjectId(req: Request): string {
  const result = idParamSchema.safeParse(req.params.id);
  if (!result.success) {
    throw new AppError(400, result.error.issues[0]?.message ?? 'Invalid project ID');
  }
  return result.data;
}

export const projectsRouter = Router();

projectsRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await prisma.project.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    res.json(rows.map(serializeProject));
  } catch (err) {
    next(err);
  }
});

projectsRouter.post('/reset-demo', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await prisma.$transaction([
      prisma.project.deleteMany(),
      ...DEMO_PROJECTS.map((project) =>
        prisma.project.create({
          data: {
            id: project.id,
            code: project.code,
            name: project.name,
            description: project.description,
            industry: project.industry,
            templateId: project.templateId,
            status: project.status,
            health: project.health,
            startDate: project.startDate,
            endDate: project.endDate,
            managerId: project.managerId,
            memberIds: JSON.stringify(project.memberIds),
            color: project.color,
            phases: JSON.stringify(project.phases),
            createdAt: project.createdAt,
          },
        })
      ),
    ]);

    const rows = await prisma.project.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    res.json(rows.map(serializeProject));
  } catch (err) {
    next(err);
  }
});

projectsRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseProjectId(req);
    const row = await prisma.project.findUnique({ where: { id } });
    if (!row) {
      throw new AppError(404, 'Project not found');
    }
    res.json(serializeProject(row));
  } catch (err) {
    next(err);
  }
});

projectsRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = createProjectSchema.parse(req.body);
    const projectId = parsed.id || `proj-${Date.now()}`;
    const createdAt = parsed.createdAt || new Date().toISOString().slice(0, 10);
    const uniqueMembers = Array.from(new Set(parsed.memberIds));

    const row = await prisma.project.create({
      data: {
        id: projectId,
        code: parsed.code,
        name: parsed.name,
        description: parsed.description,
        industry: parsed.industry,
        templateId: parsed.templateId,
        status: parsed.status,
        health: parsed.health,
        startDate: parsed.startDate,
        endDate: parsed.endDate,
        managerId: parsed.managerId,
        memberIds: JSON.stringify(uniqueMembers),
        color: parsed.color,
        phases: JSON.stringify(parsed.phases),
        createdAt,
      },
    });

    res.status(201).json(serializeProject(row));
  } catch (err) {
    next(err);
  }
});

projectsRouter.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseProjectId(req);
    const parsed = updateProjectSchema.parse(req.body);

    const existing = await prisma.project.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Project not found');
    }

    const nextStartDate = parsed.startDate ?? existing.startDate;
    const nextEndDate = parsed.endDate ?? existing.endDate;
    if (nextEndDate < nextStartDate) {
      throw new AppError(400, 'Project endDate must be on or after startDate');
    }

    const row = await prisma.project.update({
      where: { id },
      data: {
        ...(parsed.code !== undefined ? { code: parsed.code } : {}),
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description } : {}),
        ...(parsed.industry !== undefined ? { industry: parsed.industry } : {}),
        ...(parsed.templateId !== undefined ? { templateId: parsed.templateId } : {}),
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
        ...(parsed.health !== undefined ? { health: parsed.health } : {}),
        ...(parsed.startDate !== undefined ? { startDate: parsed.startDate } : {}),
        ...(parsed.endDate !== undefined ? { endDate: parsed.endDate } : {}),
        ...(parsed.managerId !== undefined ? { managerId: parsed.managerId } : {}),
        ...(parsed.memberIds !== undefined
          ? { memberIds: JSON.stringify(Array.from(new Set(parsed.memberIds))) }
          : {}),
        ...(parsed.color !== undefined ? { color: parsed.color } : {}),
        ...(parsed.phases !== undefined ? { phases: JSON.stringify(parsed.phases) } : {}),
      },
    });

    res.json(serializeProject(row));
  } catch (err) {
    next(err);
  }
});

projectsRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseProjectId(req);
    const existing = await prisma.project.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Project not found');
    }

    await prisma.project.delete({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});
