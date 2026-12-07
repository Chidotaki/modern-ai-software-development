import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { serializeProject } from '../lib/projectSerializer.js';
import {
  createTaskSchema,
  getTodayCalendarDate,
  isValidCalendarDate,
  serializeTask,
  sortTasksParentsFirst,
  validateProjectTasksFinalState,
} from '../lib/taskValidation.js';
import { AppError } from '../middleware/errorHandler.js';
import { DEMO_PROJECTS, type ProjectDto } from '../data/demoProjects.js';
import { DEMO_TASKS, type TaskDto } from '../data/demoTasks.js';

const PROJECT_STATUSES = ['planning', 'active', 'on_hold', 'completed'] as const;
const PROJECT_HEALTHS = ['on_track', 'at_risk', 'off_track'] as const;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const PROJECT_ID_RE = /^[a-zA-Z0-9_-]{2,80}$/;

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
    tasks: z.array(createTaskSchema).optional(),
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

function parseProjectId(raw: unknown): string {
  const result = idParamSchema.safeParse(raw);
  if (!result.success) {
    throw new AppError(400, result.error.issues[0]?.message ?? 'Invalid project ID');
  }
  return result.data;
}

function requireAuthUserId(req: Request): string {
  if (!req.authUser?.id) {
    throw new AppError(401, 'Authentication required');
  }
  return req.authUser.id;
}

function assertProjectOwner(
  project: { ownerId: string | null } | null,
  userId: string
): asserts project is { ownerId: string } {
  if (!project) {
    throw new AppError(404, 'Project not found');
  }
  if (project.ownerId !== userId) {
    throw new AppError(403, 'Forbidden: you do not have access to this project');
  }
}

export const projectsRouter = Router();

projectsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const rows = await prisma.project.findMany({
      where: { ownerId: userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    res.json(rows.map(serializeProject));
  } catch (err) {
    next(err);
  }
});

// Development-only transactional Reset Demo Data: restores 5 projects and 61 tasks for current user
projectsRouter.post('/reset-demo', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    if (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEMO_RESET !== 'true') {
      throw new AppError(403, 'Demo reset is disabled in this environment');
    }

    const orderedTasks = sortTasksParentsFirst(DEMO_TASKS);
    const demoProjectIds = DEMO_PROJECTS.map((p) => p.id);

    const { projects, tasks } = await prisma.$transaction(async (tx) => {
      const conflicting = await tx.project.findFirst({
        where: {
          id: { in: demoProjectIds },
          ownerId: { notIn: [userId] },
        },
        select: { id: true },
      });
      if (conflicting) {
        throw new AppError(
          409,
          'Demo dataset is currently owned by another user and cannot be overwritten'
        );
      }

      await tx.task.deleteMany({ where: { project: { ownerId: userId } } });
      await tx.project.deleteMany({ where: { ownerId: userId } });

      for (const project of DEMO_PROJECTS) {
        await tx.project.create({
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
            ownerId: userId,
          },
        });
      }

      for (const task of orderedTasks) {
        await tx.task.create({
          data: {
            id: task.id,
            code: task.code,
            projectId: task.projectId,
            phaseId: task.phaseId,
            parentId: task.parentId,
            title: task.title,
            description: task.description,
            status: task.status,
            priority: task.priority,
            assigneeId: task.assigneeId,
            startDate: task.startDate,
            dueDate: task.dueDate,
            estimatedHours: task.estimatedHours,
            progress: task.progress,
            isMilestone: task.isMilestone,
            predecessorIds: JSON.stringify(task.predecessorIds),
            comments: JSON.stringify(task.comments),
            tags: JSON.stringify(task.tags),
            updatedAt: task.updatedAt,
          },
        });
      }

      await tx.appMeta.upsert({
        where: { key: 'demo_seed_v1' },
        update: { value: new Date().toISOString() },
        create: { key: 'demo_seed_v1', value: new Date().toISOString() },
      });

      const projRows = await tx.project.findMany({
        where: { ownerId: userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      });
      const taskRows = await tx.task.findMany({
        where: { project: { ownerId: userId } },
        orderBy: [{ projectId: 'asc' }, { startDate: 'asc' }, { code: 'asc' }],
      });

      return {
        projects: projRows.map(serializeProject),
        tasks: taskRows.map(serializeTask),
      };
    });

    res.json({ projects, tasks });
  } catch (err) {
    next(err);
  }
});

// GET /api/projects/:projectId/tasks
projectsRouter.get('/:projectId/tasks', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const projectId = parseProjectId(req.params.projectId);
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    assertProjectOwner(project, userId);

    const rows = await prisma.task.findMany({
      where: { projectId },
      orderBy: [{ startDate: 'asc' }, { code: 'asc' }],
    });
    res.json(rows.map(serializeTask));
  } catch (err) {
    next(err);
  }
});

projectsRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const id = parseProjectId(req.params.id);
    const row = await prisma.project.findUnique({ where: { id } });
    assertProjectOwner(row, userId);
    res.json(serializeProject(row));
  } catch (err) {
    next(err);
  }
});

// Supports both standalone project creation and atomic template Project + Task[] creation
projectsRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const parsed = createProjectSchema.parse(req.body);
    const projectId = parsed.id || `proj-${Date.now()}`;
    const createdAt = parsed.createdAt || getTodayCalendarDate();
    const uniqueMembers = Array.from(new Set(parsed.memberIds));

    const projectDto: ProjectDto = {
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
      memberIds: uniqueMembers,
      color: parsed.color,
      phases: parsed.phases,
      createdAt,
    };

    const rawTasks = parsed.tasks ?? [];
    const normalizedTasks: TaskDto[] = rawTasks.map((t, idx) => ({
      id: t.id || `t-${projectId}-${idx + 1}`,
      code: t.code,
      projectId: t.projectId,
      phaseId: t.phaseId,
      parentId: t.parentId ?? null,
      title: t.title,
      description: t.description,
      status: t.status,
      priority: t.priority,
      assigneeId: t.assigneeId ?? null,
      startDate: t.startDate,
      dueDate: t.dueDate,
      estimatedHours: t.estimatedHours,
      progress: t.progress,
      isMilestone: t.isMilestone,
      predecessorIds: Array.from(new Set(t.predecessorIds)),
      comments: t.comments,
      tags: t.tags,
      updatedAt: t.updatedAt || createdAt,
    }));

    if (normalizedTasks.length > 0) {
      validateProjectTasksFinalState(projectDto, normalizedTasks);
    }

    const orderedTasks = sortTasksParentsFirst(normalizedTasks);

    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.project.create({
        data: {
          id: projectDto.id,
          code: projectDto.code,
          name: projectDto.name,
          description: projectDto.description,
          industry: projectDto.industry,
          templateId: projectDto.templateId,
          status: projectDto.status,
          health: projectDto.health,
          startDate: projectDto.startDate,
          endDate: projectDto.endDate,
          managerId: projectDto.managerId,
          memberIds: JSON.stringify(projectDto.memberIds),
          color: projectDto.color,
          phases: JSON.stringify(projectDto.phases),
          createdAt: projectDto.createdAt,
          ownerId: userId,
        },
      });

      const createdTasks: TaskDto[] = [];
      for (const task of orderedTasks) {
        const savedTask = await tx.task.create({
          data: {
            id: task.id,
            code: task.code,
            projectId: task.projectId,
            phaseId: task.phaseId,
            parentId: task.parentId,
            title: task.title,
            description: task.description,
            status: task.status,
            priority: task.priority,
            assigneeId: task.assigneeId,
            startDate: task.startDate,
            dueDate: task.dueDate,
            estimatedHours: task.estimatedHours,
            progress: task.progress,
            isMilestone: task.isMilestone,
            predecessorIds: JSON.stringify(task.predecessorIds),
            comments: JSON.stringify(task.comments),
            tags: JSON.stringify(task.tags),
            updatedAt: task.updatedAt,
          },
        });
        createdTasks.push(serializeTask(savedTask));
      }

      return { project: serializeProject(row), tasks: createdTasks };
    });

    // Preserve backward compatibility: return project fields at top-level, with optional `tasks` when supplied
    if (parsed.tasks !== undefined) {
      res.status(201).json({ ...created.project, tasks: created.tasks });
    } else {
      res.status(201).json(created.project);
    }
  } catch (err) {
    next(err);
  }
});

projectsRouter.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const id = parseProjectId(req.params.id);
    const parsed = updateProjectSchema.parse(req.body);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.project.findUnique({ where: { id } });
      assertProjectOwner(existing, userId);

      const nextStartDate = parsed.startDate ?? existing.startDate;
      const nextEndDate = parsed.endDate ?? existing.endDate;
      if (nextEndDate < nextStartDate) {
        throw new AppError(400, 'Project endDate must be on or after startDate');
      }

      // Guard: updating project phases cannot orphan tasks referencing removed phases
      if (parsed.phases !== undefined) {
        const nextPhaseIds = new Set(parsed.phases.map((p) => p.id));
        const projectTasks = await tx.task.findMany({
          where: { projectId: id },
          select: { id: true, phaseId: true },
        });
        const orphaned = projectTasks.find((t) => !nextPhaseIds.has(t.phaseId));
        if (orphaned) {
          throw new AppError(
            400,
            `Cannot remove phase "${orphaned.phaseId}" because task "${orphaned.id}" still references it`
          );
        }
      }

      const row = await tx.project.update({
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

      return serializeProject(row);
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

projectsRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const id = parseProjectId(req.params.id);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.project.findUnique({ where: { id } });
      assertProjectOwner(existing, userId);
      await tx.task.deleteMany({ where: { projectId: id } });
      await tx.project.delete({ where: { id } });
    });

    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});
