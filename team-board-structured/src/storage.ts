import { MAX_TITLE_LENGTH, type Task, type TaskStatus } from './types';

const STORAGE_KEY = 'team-board-structured:tasks';
const VALID_STATUSES = new Set<TaskStatus>(['todo', 'doing', 'done']);

export function validateTaskTitle(rawTitle: string): string | null {
  const trimmed = rawTitle.trim();
  if (trimmed.length === 0) {
    return 'Task title is required and cannot be empty or whitespace only.';
  }
  if (trimmed.length > MAX_TITLE_LENGTH) {
    return `Task title must be ${MAX_TITLE_LENGTH} characters or fewer (currently ${trimmed.length}).`;
  }
  return null;
}

export function loadTasks(): Task[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Task =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as Task).id === 'string' &&
        typeof (item as Task).title === 'string' &&
        typeof (item as Task).createdAt === 'string' &&
        VALID_STATUSES.has((item as Task).status)
    );
  } catch {
    return [];
  }
}

export function saveTasks(tasks: Task[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}
