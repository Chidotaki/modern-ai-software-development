import type { Task as PrismaTask } from '@prisma/client';
import { z } from 'zod';
import type { TaskCommentDto, TaskDto } from '../data/demoTasks.js';
import type { ProjectDto } from '../data/demoProjects.js';
import { AppError } from '../middleware/errorHandler.js';

export const TASK_STATUSES = [
  'todo',
  'in_progress',
  'review',
  'blocked',
  'completed',
  'cancelled',
] as const;

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ENTITY_ID_RE = /^[a-zA-Z0-9._-]{2,80}$/;

export function getTodayCalendarDate(
  now = new Date(),
  timeZone = process.env.APP_TIMEZONE || 'Asia/Ho_Chi_Minh'
): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const d = String(now.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

export function isValidCalendarDate(dateStr: string): boolean {
  if (!ISO_DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export const calendarDateSchema = z
  .string()
  .refine(isValidCalendarDate, 'Date must be a valid YYYY-MM-DD calendar date');

export const taskIdParamSchema = z
  .string()
  .trim()
  .regex(ENTITY_ID_RE, 'Invalid task ID format');

export const taskCommentSchema = z.object({
  id: z.string().trim().min(1).max(80),
  userId: z.string().trim().min(1, 'Comment userId is required').max(80),
  text: z.string().trim().min(1, 'Comment text is required').max(2000),
  createdAt: z.string().trim().min(1).max(60),
});

export const createCommentSchema = z.object({
  userId: z.string().trim().min(1, 'Comment userId is required').max(80),
  text: z
    .string({ required_error: 'Comment text is required' })
    .trim()
    .min(1, 'Comment text is required')
    .max(2000, 'Comment text must be 2000 characters or fewer'),
});

export const createTaskSchema = z
  .object({
    id: z.string().trim().regex(ENTITY_ID_RE, 'Invalid task ID format').optional(),
    code: z
      .string({ required_error: 'Task code is required' })
      .trim()
      .min(1, 'Task code is required')
      .max(32, 'Task code must be 32 characters or fewer'),
    projectId: z.string().trim().regex(ENTITY_ID_RE, 'Invalid projectId format'),
    phaseId: z.string().trim().min(1, 'phaseId is required').max(80),
    parentId: z
      .string()
      .trim()
      .regex(ENTITY_ID_RE, 'Invalid parentId format')
      .nullable()
      .optional()
      .default(null),
    title: z
      .string({ required_error: 'Task title is required' })
      .trim()
      .min(1, 'Task title is required')
      .max(200, 'Task title must be 200 characters or fewer'),
    description: z
      .string()
      .trim()
      .max(2000, 'Description must be 2000 characters or fewer')
      .optional()
      .default(''),
    status: z.enum(TASK_STATUSES).optional().default('todo'),
    priority: z.enum(TASK_PRIORITIES).optional().default('medium'),
    assigneeId: z.string().trim().min(1).max(80).nullable().optional().default(null),
    startDate: calendarDateSchema,
    dueDate: calendarDateSchema,
    estimatedHours: z
      .number()
      .finite()
      .min(0, 'estimatedHours cannot be negative')
      .optional()
      .default(0),
    progress: z
      .number()
      .int('progress must be an integer')
      .min(0, 'progress must be between 0 and 100')
      .max(100, 'progress must be between 0 and 100')
      .optional()
      .default(0),
    isMilestone: z.boolean().optional().default(false),
    predecessorIds: z
      .array(z.string().trim().regex(ENTITY_ID_RE, 'Invalid predecessorId format'))
      .optional()
      .default([]),
    comments: z.array(taskCommentSchema).optional().default([]),
    tags: z.array(z.string().trim().min(1).max(50)).optional().default([]),
    updatedAt: z.string().trim().min(1).max(60).optional(),
  })
  .refine((data) => data.dueDate >= data.startDate, {
    message: 'Task dueDate must be on or after startDate',
    path: ['dueDate'],
  });

export const updateTaskFieldsSchema = z.object({
  code: z.string().trim().min(1, 'Task code cannot be empty').max(32).optional(),
  phaseId: z.string().trim().min(1, 'phaseId cannot be empty').max(80).optional(),
  parentId: z
    .string()
    .trim()
    .regex(ENTITY_ID_RE, 'Invalid parentId format')
    .nullable()
    .optional(),
  title: z
    .string()
    .trim()
    .min(1, 'Task title cannot be empty')
    .max(200, 'Task title must be 200 characters or fewer')
    .optional(),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be 2000 characters or fewer')
    .optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assigneeId: z.string().trim().min(1).max(80).nullable().optional(),
  startDate: calendarDateSchema.optional(),
  dueDate: calendarDateSchema.optional(),
  estimatedHours: z
    .number()
    .finite()
    .min(0, 'estimatedHours cannot be negative')
    .optional(),
  progress: z
    .number()
    .int('progress must be an integer')
    .min(0, 'progress must be between 0 and 100')
    .max(100, 'progress must be between 0 and 100')
    .optional(),
  isMilestone: z.boolean().optional(),
  predecessorIds: z
    .array(z.string().trim().regex(ENTITY_ID_RE, 'Invalid predecessorId format'))
    .optional(),
  comments: z.array(taskCommentSchema).optional(),
  tags: z.array(z.string().trim().min(1).max(50)).optional(),
  updatedAt: z.string().trim().min(1).max(60).optional(),
});

export const updateTaskSchema = updateTaskFieldsSchema.refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided to update' }
);

export const batchUpdateSchema = z
  .object({
    tasks: z
      .array(
        z.object({
          id: taskIdParamSchema,
          updates: updateTaskSchema,
        })
      )
      .optional()
      .default([]),
    projects: z
      .array(
        z.object({
          id: z.string().trim().regex(ENTITY_ID_RE, 'Invalid project ID format'),
          updates: z
            .object({
              endDate: calendarDateSchema.optional(),
              startDate: calendarDateSchema.optional(),
              memberIds: z.array(z.string().trim().min(1).max(80)).min(1).optional(),
              status: z.enum(['planning', 'active', 'on_hold', 'completed']).optional(),
              health: z.enum(['on_track', 'at_risk', 'off_track']).optional(),
            })
            .refine((u) => Object.keys(u).length > 0, {
              message: 'Project update in batch must include at least one field',
            }),
        })
      )
      .optional()
      .default([]),
  })
  .refine((data) => data.tasks.length > 0 || data.projects.length > 0, {
    message: 'Batch update must include at least one task or project update',
  });

export function serializeTask(row: PrismaTask): TaskDto {
  const safeParseArray = <T>(raw: string): T[] => {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  };

  return {
    id: row.id,
    code: row.code,
    projectId: row.projectId,
    phaseId: row.phaseId,
    parentId: row.parentId ?? null,
    title: row.title,
    description: row.description,
    status: row.status as TaskDto['status'],
    priority: row.priority as TaskDto['priority'],
    assigneeId: row.assigneeId ?? null,
    startDate: row.startDate,
    dueDate: row.dueDate,
    estimatedHours: row.estimatedHours,
    progress: row.progress,
    isMilestone: row.isMilestone,
    predecessorIds: safeParseArray<string>(row.predecessorIds),
    comments: safeParseArray<TaskCommentDto>(row.comments),
    tags: safeParseArray<string>(row.tags),
    updatedAt: row.updatedAt,
  };
}

export function getTaskAndAllDescendantIds(
  tasks: Pick<TaskDto, 'id' | 'parentId'>[],
  rootTaskId: string
): Set<string> {
  const result = new Set<string>([rootTaskId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const task of tasks) {
      if (task.parentId && result.has(task.parentId) && !result.has(task.id)) {
        result.add(task.id);
        expanded = true;
      }
    }
  }
  return result;
}

export function hasParentCycle(
  taskMap: Map<string, Pick<TaskDto, 'id' | 'parentId'>>,
  taskId: string,
  parentId: string | null
): boolean {
  if (!parentId) return false;
  if (parentId === taskId) return true;
  const visited = new Set<string>([taskId]);
  let curr: string | null = parentId;
  while (curr) {
    if (visited.has(curr)) return true;
    visited.add(curr);
    curr = taskMap.get(curr)?.parentId ?? null;
  }
  return false;
}

export function hasDependencyCycle(
  taskMap: Map<string, Pick<TaskDto, 'id' | 'predecessorIds'>>,
  startTaskId: string
): boolean {
  const visiting = new Set<string>();
  const visited = new Set<string>();

  function dfs(id: string): boolean {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    const task = taskMap.get(id);
    if (task) {
      for (const predId of task.predecessorIds) {
        if (dfs(predId)) return true;
      }
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  }

  return dfs(startTaskId);
}

/**
 * Validates the proposed final state of a project's tasks against all NexoFlow domain rules.
 */
export function validateProjectTasksFinalState(
  project: ProjectDto,
  projectTasks: TaskDto[],
  targetTaskIds?: Set<string>
): void {
  const phaseIds = new Set(project.phases.map((p) => p.id));
  const taskMap = new Map(projectTasks.map((t) => [t.id, t]));
  const seenCodes = new Map<string, string>();

  for (const task of projectTasks) {
    const existingWithCode = seenCodes.get(task.code);
    if (existingWithCode && existingWithCode !== task.id) {
      throw new AppError(
        409,
        `Task code "${task.code}" already exists in project "${project.id}"`
      );
    }
    seenCodes.set(task.code, task.id);

    if (targetTaskIds && !targetTaskIds.has(task.id)) continue;

    if (task.projectId !== project.id) {
      throw new AppError(400, `Task "${task.id}" does not belong to project "${project.id}"`);
    }

    if (phaseIds.size > 0 && !phaseIds.has(task.phaseId)) {
      throw new AppError(
        400,
        `Phase "${task.phaseId}" does not belong to project "${project.id}"`
      );
    }

    if (task.dueDate < task.startDate) {
      throw new AppError(400, 'Task dueDate must be on or after startDate');
    }

    if (task.parentId !== null) {
      if (task.parentId === task.id) {
        throw new AppError(400, 'A task cannot be its own parent');
      }
      const parent = taskMap.get(task.parentId);
      if (!parent) {
        throw new AppError(
          400,
          `Parent task "${task.parentId}" does not exist in project "${project.id}"`
        );
      }
      if (hasParentCycle(taskMap, task.id, task.parentId)) {
        throw new AppError(400, 'Circular parent-child task relationship is not allowed');
      }
    }

    for (const predId of task.predecessorIds) {
      if (predId === task.id) {
        throw new AppError(400, 'A task cannot depend on itself');
      }
      const pred = taskMap.get(predId);
      if (!pred) {
        throw new AppError(
          400,
          `Predecessor task "${predId}" does not exist in project "${project.id}"`
        );
      }
    }

    if (hasDependencyCycle(taskMap, task.id)) {
      throw new AppError(400, 'Circular task dependency is not allowed');
    }
  }
}

export function sortTasksParentsFirst<T extends { id: string; parentId?: string | null }>(
  tasks: T[]
): T[] {
  const ordered: T[] = [];
  const insertedIds = new Set<string>();
  const allIds = new Set(tasks.map((t) => t.id));
  let remaining = [...tasks];

  while (remaining.length > 0) {
    const nextBatch = remaining.filter(
      (t) => !t.parentId || !allIds.has(t.parentId) || insertedIds.has(t.parentId)
    );
    if (nextBatch.length === 0) {
      throw new AppError(400, 'Circular parent-child task relationship is not allowed');
    }
    for (const task of nextBatch) {
      ordered.push(task);
      insertedIds.add(task.id);
    }
    remaining = remaining.filter((t) => !insertedIds.has(t.id));
  }

  return ordered;
}
