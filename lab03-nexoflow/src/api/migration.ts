import type { Project, Task } from '../models/types';
import { projectsApi } from './projects';
import { tasksApi } from './tasks';

export interface WorkspaceExportSnapshot {
  version: 1;
  exportedAt: string;
  projects: Project[];
  tasks: Task[];
}

export interface ImportMigrationReport {
  projectsCreated: number;
  projectsUpdated: number;
  tasksCreated: number;
  tasksUpdated: number;
  failures: { entity: 'project' | 'task'; id: string; error: string }[];
  completed: boolean;
}

const LEGACY_STORAGE_KEY = 'nexoflow-pm-demo-v1';
const LEGACY_MIGRATION_DONE_KEY = 'nexoflow-full-migrated-v1';

function sortParentsFirst(tasks: Task[]): Task[] {
  const ordered: Task[] = [];
  const inserted = new Set<string>();
  const allIds = new Set(tasks.map((t) => t.id));
  let remaining = [...tasks];

  while (remaining.length > 0) {
    const batch = remaining.filter(
      (t) => !t.parentId || !allIds.has(t.parentId) || inserted.has(t.parentId)
    );
    if (batch.length === 0) {
      // Fallback for malformed cycles: append remaining so API validation reports the exact error
      return [...ordered, ...remaining];
    }
    for (const t of batch) {
      ordered.push(t);
      inserted.add(t.id);
    }
    remaining = remaining.filter((t) => !inserted.has(t.id));
  }
  return ordered;
}

export function buildExportSnapshot(projects: Project[], tasks: Task[]): WorkspaceExportSnapshot {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    projects,
    tasks,
  };
}

/**
 * Explicit, idempotent import of a WorkspaceExportSnapshot into the Lab 03 backend.
 * Handles user-created records, modified demo records, multi-level subtasks, comments,
 * and dependencies (attached after all tasks exist). Never marks completion if any record fails.
 */
export async function importWorkspaceSnapshotToBackend(
  snapshot: Pick<WorkspaceExportSnapshot, 'projects' | 'tasks'>
): Promise<ImportMigrationReport> {
  const report: ImportMigrationReport = {
    projectsCreated: 0,
    projectsUpdated: 0,
    tasksCreated: 0,
    tasksUpdated: 0,
    failures: [],
    completed: false,
  };

  const existingProjects = await projectsApi.list();
  const existingProjectIds = new Set(existingProjects.map((p) => p.id));

  for (const project of snapshot.projects) {
    try {
      if (existingProjectIds.has(project.id)) {
        const { id, createdAt: _createdAt, ...updates } = project;
        await projectsApi.update(id, updates);
        report.projectsUpdated++;
      } else {
        await projectsApi.create(project);
        existingProjectIds.add(project.id);
        report.projectsCreated++;
      }
    } catch (err) {
      report.failures.push({
        entity: 'project',
        id: project.id,
        error: err instanceof Error ? err.message : 'Project import failed',
      });
    }
  }

  const existingTasks = await tasksApi.list();
  const existingTaskIds = new Set(existingTasks.map((t) => t.id));
  const orderedTasks = sortParentsFirst(snapshot.tasks);

  // Pass 1: create/update tasks parent-first without predecessorIds (so cross-order deps succeed)
  for (const task of orderedTasks) {
    if (!existingProjectIds.has(task.projectId)) {
      report.failures.push({
        entity: 'task',
        id: task.id,
        error: `Referenced project "${task.projectId}" does not exist`,
      });
      continue;
    }
    try {
      if (existingTaskIds.has(task.id)) {
        const { id, projectId: _pid, predecessorIds: _preds, ...updates } = task;
        await tasksApi.update(id, updates);
        report.tasksUpdated++;
      } else {
        await tasksApi.create({ ...task, predecessorIds: [] });
        existingTaskIds.add(task.id);
        report.tasksCreated++;
      }
    } catch (err) {
      report.failures.push({
        entity: 'task',
        id: task.id,
        error: err instanceof Error ? err.message : 'Task import failed',
      });
    }
  }

  // Pass 2: attach predecessorIds once all task IDs exist in SQLite
  for (const task of orderedTasks) {
    if (!task.predecessorIds || task.predecessorIds.length === 0) continue;
    if (!existingTaskIds.has(task.id)) continue;
    try {
      await tasksApi.update(task.id, { predecessorIds: task.predecessorIds });
    } catch (err) {
      report.failures.push({
        entity: 'task',
        id: task.id,
        error: err instanceof Error ? err.message : 'Dependency import failed',
      });
    }
  }

  report.completed = report.failures.length === 0;
  return report;
}

/**
 * Inspects same-origin legacy localStorage (`nexoflow-pm-demo-v1`) for unmigrated
 * projects/tasks. Note: Lab 02 (port 5175) and Lab 03 (port 5176) have distinct browser
 * origins; transferring data between ports requires explicit export/import via
 * `buildExportSnapshot` + `importWorkspaceSnapshotToBackend`.
 */
export function readLegacyLocalStorageSnapshot(): Pick<
  WorkspaceExportSnapshot,
  'projects' | 'tasks'
> | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  if (window.localStorage.getItem(LEGACY_MIGRATION_DONE_KEY) === 'true') return null;
  const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      state?: { projects?: Project[]; tasks?: Task[] };
    };
    const projects = Array.isArray(parsed?.state?.projects) ? parsed.state.projects : [];
    const tasks = Array.isArray(parsed?.state?.tasks) ? parsed.state.tasks : [];
    if (projects.length === 0 && tasks.length === 0) return null;
    return { projects, tasks };
  } catch {
    return null;
  }
}

export function markLegacyMigrationCompleted(): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(LEGACY_MIGRATION_DONE_KEY, 'true');
  }
}
