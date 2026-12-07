import { Router, type NextFunction, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { serializeProject } from '../lib/projectSerializer.js';
import {
  batchUpdateSchema,
  createCommentSchema,
  createTaskSchema,
  ENTITY_ID_RE,
  getTaskAndAllDescendantIds,
  getTodayCalendarDate,
  serializeTask,
  taskIdParamSchema,
  updateTaskSchema,
  validateProjectTasksFinalState,
} from '../lib/taskValidation.js';
import { AppError } from '../middleware/errorHandler.js';
import type { ProjectDto } from '../data/demoProjects.js';
import type { TaskCommentDto, TaskDto } from '../data/demoTasks.js';

function parseTaskId(req: Request): string {
  const result = taskIdParamSchema.safeParse(req.params.id);
  if (!result.success) {
    throw new AppError(400, result.error.issues[0]?.message ?? 'Invalid task ID');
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

function sanitizeCommentAuthors(
  incoming: TaskCommentDto[],
  existing: TaskCommentDto[],
  authUserId: string
): TaskCommentDto[] {
  const existingAuthorById = new Map(existing.map((c) => [c.id, c.userId]));
  return incoming.map((c) => ({
    ...c,
    userId: existingAuthorById.get(c.id) ?? authUserId,
  }));
}

export const tasksRouter = Router();

// GET /api/tasks and GET /api/tasks?projectId=:projectId
tasksRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const rawProjectId = req.query.projectId;
    if (rawProjectId !== undefined) {
      if (typeof rawProjectId !== 'string' || !ENTITY_ID_RE.test(rawProjectId.trim())) {
        throw new AppError(400, 'Invalid projectId query parameter');
      }
      const projectId = rawProjectId.trim();
      const project = await prisma.project.findUnique({
        where: { id: projectId },
        select: { ownerId: true },
      });
      assertProjectOwner(project, userId);

      const rows = await prisma.task.findMany({
        where: { projectId },
        orderBy: [{ startDate: 'asc' }, { code: 'asc' }],
      });
      res.json(rows.map(serializeTask));
      return;
    }

    const rows = await prisma.task.findMany({
      where: { project: { ownerId: userId } },
      orderBy: [{ projectId: 'asc' }, { startDate: 'asc' }, { code: 'asc' }],
    });
    res.json(rows.map(serializeTask));
  } catch (err) {
    next(err);
  }
});

// Static route PUT /api/tasks/batch MUST be registered before parameterized /:id routes
// Supports atomic combined Project + Task updates (Action Center, Smart Impact Preview, Undo/Redo)
tasksRouter.put('/batch', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const parsed = batchUpdateSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const taskUpdateMap = new Map(parsed.tasks.map((item) => [item.id, item.updates]));
      const projectUpdateMap = new Map(parsed.projects.map((item) => [item.id, item.updates]));

      const targetTaskIds = Array.from(taskUpdateMap.keys());
      const existingTargetTaskRows =
        targetTaskIds.length > 0
          ? await tx.task.findMany({ where: { id: { in: targetTaskIds } } })
          : [];

      if (existingTargetTaskRows.length !== targetTaskIds.length) {
        const foundIds = new Set(existingTargetTaskRows.map((t) => t.id));
        const missing = targetTaskIds.find((id) => !foundIds.has(id));
        throw new AppError(404, `Task "${missing}" not found`);
      }

      const affectedProjectIds = new Set<string>([
        ...existingTargetTaskRows.map((t) => t.projectId),
        ...projectUpdateMap.keys(),
      ]);

      const projectRows = await tx.project.findMany({
        where: { id: { in: Array.from(affectedProjectIds) } },
      });

      if (projectRows.length !== affectedProjectIds.size) {
        const foundProjIds = new Set(projectRows.map((p) => p.id));
        const missingProj = Array.from(affectedProjectIds).find((id) => !foundProjIds.has(id));
        throw new AppError(404, `Project "${missingProj}" not found`);
      }

      for (const projRow of projectRows) {
        assertProjectOwner(projRow, userId);
      }

      // Compute and validate proposed final Project states
      const finalProjectsById = new Map<string, ProjectDto>();
      for (const row of projectRows) {
        const base = serializeProject(row);
        const patch = projectUpdateMap.get(base.id);
        if (patch) {
          const nextStart = patch.startDate ?? base.startDate;
          const nextEnd = patch.endDate ?? base.endDate;
          if (nextEnd < nextStart) {
            throw new AppError(400, 'Project endDate must be on or after startDate');
          }
          finalProjectsById.set(base.id, {
            ...base,
            startDate: nextStart,
            endDate: nextEnd,
            ...(patch.memberIds !== undefined
              ? { memberIds: Array.from(new Set(patch.memberIds)) }
              : {}),
            ...(patch.status !== undefined ? { status: patch.status } : {}),
            ...(patch.health !== undefined ? { health: patch.health } : {}),
          });
        } else {
          finalProjectsById.set(base.id, base);
        }
      }

      // Load all tasks in affected projects and validate proposed final Task states
      const allAffectedProjectTasks = await tx.task.findMany({
        where: { projectId: { in: Array.from(affectedProjectIds) } },
      });

      const tasksByProject = new Map<string, TaskDto[]>();
      for (const row of allAffectedProjectTasks) {
        const base = serializeTask(row);
        const patch = taskUpdateMap.get(base.id);
        const nextTask: TaskDto = patch
          ? {
              ...base,
              ...(patch.code !== undefined ? { code: patch.code } : {}),
              ...(patch.phaseId !== undefined ? { phaseId: patch.phaseId } : {}),
              ...(patch.parentId !== undefined ? { parentId: patch.parentId } : {}),
              ...(patch.title !== undefined ? { title: patch.title } : {}),
              ...(patch.description !== undefined ? { description: patch.description } : {}),
              ...(patch.status !== undefined ? { status: patch.status } : {}),
              ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
              ...(patch.assigneeId !== undefined ? { assigneeId: patch.assigneeId } : {}),
              ...(patch.startDate !== undefined ? { startDate: patch.startDate } : {}),
              ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
              ...(patch.estimatedHours !== undefined
                ? { estimatedHours: patch.estimatedHours }
                : {}),
              ...(patch.progress !== undefined ? { progress: patch.progress } : {}),
              ...(patch.isMilestone !== undefined ? { isMilestone: patch.isMilestone } : {}),
              ...(patch.predecessorIds !== undefined
                ? { predecessorIds: Array.from(new Set(patch.predecessorIds)) }
                : {}),
              ...(patch.comments !== undefined
                ? { comments: sanitizeCommentAuthors(patch.comments, base.comments, userId) }
                : {}),
              ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
              updatedAt: patch.updatedAt ?? getTodayCalendarDate(),
            }
          : base;

        const list = tasksByProject.get(nextTask.projectId) ?? [];
        list.push(nextTask);
        tasksByProject.set(nextTask.projectId, list);
      }

      const targetTaskIdSet = new Set(targetTaskIds);
      for (const [projId, projTasks] of tasksByProject.entries()) {
        const proj = finalProjectsById.get(projId)!;
        validateProjectTasksFinalState(proj, projTasks, targetTaskIdSet);
      }

      // Commit project updates
      const updatedProjects: ProjectDto[] = [];
      for (const projId of projectUpdateMap.keys()) {
        const finalProj = finalProjectsById.get(projId)!;
        const saved = await tx.project.update({
          where: { id: projId },
          data: {
            startDate: finalProj.startDate,
            endDate: finalProj.endDate,
            memberIds: JSON.stringify(finalProj.memberIds),
            status: finalProj.status,
            health: finalProj.health,
          },
        });
        updatedProjects.push(serializeProject(saved));
      }

      // Commit task updates
      const updatedTasks: TaskDto[] = [];
      for (const taskId of targetTaskIds) {
        const projId = existingTargetTaskRows.find((t) => t.id === taskId)!.projectId;
        const finalTask = tasksByProject
          .get(projId)!
          .find((t) => t.id === taskId)!;
        const saved = await tx.task.update({
          where: { id: taskId },
          data: {
            code: finalTask.code,
            phaseId: finalTask.phaseId,
            parentId: finalTask.parentId,
            title: finalTask.title,
            description: finalTask.description,
            status: finalTask.status,
            priority: finalTask.priority,
            assigneeId: finalTask.assigneeId,
            startDate: finalTask.startDate,
            dueDate: finalTask.dueDate,
            estimatedHours: finalTask.estimatedHours,
            progress: finalTask.progress,
            isMilestone: finalTask.isMilestone,
            predecessorIds: JSON.stringify(finalTask.predecessorIds),
            comments: JSON.stringify(finalTask.comments),
            tags: JSON.stringify(finalTask.tags),
            updatedAt: finalTask.updatedAt,
          },
        });
        updatedTasks.push(serializeTask(saved));
      }

      return { tasks: updatedTasks, projects: updatedProjects };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks (supports both top-level tasks and multi-level subtasks via parentId)
tasksRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const parsed = createTaskSchema.parse(req.body);
    const taskId =
      parsed.id || `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const updatedAt = parsed.updatedAt || getTodayCalendarDate();

    const created = await prisma.$transaction(async (tx) => {
      const projectRow = await tx.project.findUnique({
        where: { id: parsed.projectId },
      });
      assertProjectOwner(projectRow, userId);
      const project = serializeProject(projectRow);

      const existingRows = await tx.task.findMany({
        where: { projectId: parsed.projectId },
      });
      const existingTasks = existingRows.map(serializeTask);

      if (existingTasks.some((t) => t.id === taskId)) {
        throw new AppError(409, `Task "${taskId}" already exists`);
      }

      const candidateTask: TaskDto = {
        id: taskId,
        code: parsed.code,
        projectId: parsed.projectId,
        phaseId: parsed.phaseId,
        parentId: parsed.parentId ?? null,
        title: parsed.title,
        description: parsed.description,
        status: parsed.status,
        priority: parsed.priority,
        assigneeId: parsed.assigneeId ?? null,
        startDate: parsed.startDate,
        dueDate: parsed.dueDate,
        estimatedHours: parsed.estimatedHours,
        progress: parsed.progress,
        isMilestone: parsed.isMilestone,
        predecessorIds: Array.from(new Set(parsed.predecessorIds)),
        comments: sanitizeCommentAuthors(parsed.comments, [], userId),
        tags: parsed.tags,
        updatedAt,
      };

      validateProjectTasksFinalState(
        project,
        [...existingTasks, candidateTask],
        new Set([taskId])
      );

      const saved = await tx.task.create({
        data: {
          id: candidateTask.id,
          code: candidateTask.code,
          projectId: candidateTask.projectId,
          phaseId: candidateTask.phaseId,
          parentId: candidateTask.parentId,
          title: candidateTask.title,
          description: candidateTask.description,
          status: candidateTask.status,
          priority: candidateTask.priority,
          assigneeId: candidateTask.assigneeId,
          startDate: candidateTask.startDate,
          dueDate: candidateTask.dueDate,
          estimatedHours: candidateTask.estimatedHours,
          progress: candidateTask.progress,
          isMilestone: candidateTask.isMilestone,
          predecessorIds: JSON.stringify(candidateTask.predecessorIds),
          comments: JSON.stringify(candidateTask.comments),
          tags: JSON.stringify(candidateTask.tags),
          updatedAt: candidateTask.updatedAt,
        },
      });

      return serializeTask(saved);
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// GET /api/tasks/:id
tasksRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const id = parseTaskId(req);
    const row = await prisma.task.findUnique({
      where: { id },
      include: { project: { select: { ownerId: true } } },
    });
    if (!row) {
      throw new AppError(404, 'Task not found');
    }
    assertProjectOwner(row.project, userId);
    res.json(serializeTask(row));
  } catch (err) {
    next(err);
  }
});

// PUT /api/tasks/:id
tasksRouter.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const id = parseTaskId(req);
    const parsed = updateTaskSchema.parse(req.body);

    const updated = await prisma.$transaction(async (tx) => {
      const existingRow = await tx.task.findUnique({ where: { id } });
      if (!existingRow) {
        throw new AppError(404, 'Task not found');
      }

      const projectRow = await tx.project.findUnique({
        where: { id: existingRow.projectId },
      });
      assertProjectOwner(projectRow, userId);
      const project = serializeProject(projectRow);

      const allProjectRows = await tx.task.findMany({
        where: { projectId: existingRow.projectId },
      });
      const existing = serializeTask(existingRow);

      const nextTask: TaskDto = {
        ...existing,
        ...(parsed.code !== undefined ? { code: parsed.code } : {}),
        ...(parsed.phaseId !== undefined ? { phaseId: parsed.phaseId } : {}),
        ...(parsed.parentId !== undefined ? { parentId: parsed.parentId } : {}),
        ...(parsed.title !== undefined ? { title: parsed.title } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description } : {}),
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
        ...(parsed.priority !== undefined ? { priority: parsed.priority } : {}),
        ...(parsed.assigneeId !== undefined ? { assigneeId: parsed.assigneeId } : {}),
        ...(parsed.startDate !== undefined ? { startDate: parsed.startDate } : {}),
        ...(parsed.dueDate !== undefined ? { dueDate: parsed.dueDate } : {}),
        ...(parsed.estimatedHours !== undefined
          ? { estimatedHours: parsed.estimatedHours }
          : {}),
        ...(parsed.progress !== undefined ? { progress: parsed.progress } : {}),
        ...(parsed.isMilestone !== undefined ? { isMilestone: parsed.isMilestone } : {}),
        ...(parsed.predecessorIds !== undefined
          ? { predecessorIds: Array.from(new Set(parsed.predecessorIds)) }
          : {}),
        ...(parsed.comments !== undefined
          ? { comments: sanitizeCommentAuthors(parsed.comments, existing.comments, userId) }
          : {}),
        ...(parsed.tags !== undefined ? { tags: parsed.tags } : {}),
        updatedAt: parsed.updatedAt ?? getTodayCalendarDate(),
      };

      const proposedProjectTasks = allProjectRows.map((row) =>
        row.id === id ? nextTask : serializeTask(row)
      );

      validateProjectTasksFinalState(project, proposedProjectTasks, new Set([id]));

      const saved = await tx.task.update({
        where: { id },
        data: {
          code: nextTask.code,
          phaseId: nextTask.phaseId,
          parentId: nextTask.parentId,
          title: nextTask.title,
          description: nextTask.description,
          status: nextTask.status,
          priority: nextTask.priority,
          assigneeId: nextTask.assigneeId,
          startDate: nextTask.startDate,
          dueDate: nextTask.dueDate,
          estimatedHours: nextTask.estimatedHours,
          progress: nextTask.progress,
          isMilestone: nextTask.isMilestone,
          predecessorIds: JSON.stringify(nextTask.predecessorIds),
          comments: JSON.stringify(nextTask.comments),
          tags: JSON.stringify(nextTask.tags),
          updatedAt: nextTask.updatedAt,
        },
      });

      return serializeTask(saved);
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks/:id/comments
tasksRouter.post('/:id/comments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const id = parseTaskId(req);
    const parsed = createCommentSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const existingRow = await tx.task.findUnique({
        where: { id },
        include: { project: { select: { ownerId: true } } },
      });
      if (!existingRow) {
        throw new AppError(404, 'Task not found');
      }
      assertProjectOwner(existingRow.project, userId);
      const existing = serializeTask(existingRow);
      const comment: TaskCommentDto = {
        id: `cm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId,
        text: parsed.text,
        createdAt: new Date().toISOString(),
      };
      const nextComments = [...existing.comments, comment];

      const saved = await tx.task.update({
        where: { id },
        data: {
          comments: JSON.stringify(nextComments),
          updatedAt: getTodayCalendarDate(),
        },
      });

      return { comment, task: serializeTask(saved) };
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/tasks/:id (recursive descendant deletion + dependency cleanup)
tasksRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuthUserId(req);
    const id = parseTaskId(req);

    const deletedIds = await prisma.$transaction(async (tx) => {
      const targetRow = await tx.task.findUnique({
        where: { id },
        include: { project: { select: { ownerId: true } } },
      });
      if (!targetRow) {
        throw new AppError(404, 'Task not found');
      }
      assertProjectOwner(targetRow.project, userId);

      const projectRows = await tx.task.findMany({
        where: { projectId: targetRow.projectId },
      });
      const projectTasks = projectRows.map(serializeTask);
      const removedIds = getTaskAndAllDescendantIds(projectTasks, id);

      // Clean predecessor references on surviving tasks in the same project
      for (const task of projectTasks) {
        if (removedIds.has(task.id)) continue;
        const filtered = task.predecessorIds.filter((pid) => !removedIds.has(pid));
        if (filtered.length !== task.predecessorIds.length) {
          await tx.task.update({
            where: { id: task.id },
            data: { predecessorIds: JSON.stringify(filtered) },
          });
        }
      }

      // Delete descendants and root atomically (bottom-up or deleteMany)
      await tx.task.deleteMany({
        where: { id: { in: Array.from(removedIds) } },
      });

      return Array.from(removedIds);
    });

    res.json({ deleted: true, id, deletedIds });
  } catch (err) {
    next(err);
  }
});
