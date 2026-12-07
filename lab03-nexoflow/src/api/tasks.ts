import type { Project, Task, TaskComment } from '../models/types';

export interface BatchTaskUpdateItem {
  id: string;
  updates: Partial<Omit<Task, 'id' | 'projectId'>>;
}

export interface BatchProjectUpdateItem {
  id: string;
  updates: Partial<Pick<Project, 'startDate' | 'endDate' | 'memberIds' | 'status' | 'health'>>;
}

export interface BatchUpdatePayload {
  tasks?: BatchTaskUpdateItem[];
  projects?: BatchProjectUpdateItem[];
}

export interface BatchUpdateResponse {
  tasks: Task[];
  projects: Project[];
}

export interface DeleteTaskResponse {
  deleted: boolean;
  id: string;
  deletedIds: string[];
}

export interface AddCommentResponse {
  comment: TaskComment;
  task: Task;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      ...init,
    });
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? `Network error: ${err.message}`
        : 'Network error while contacting the task API'
    );
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    const message =
      body &&
      typeof body === 'object' &&
      'error' in body &&
      typeof (body as { error: unknown }).error === 'string'
        ? (body as { error: string }).error
        : `API request failed (${res.status})`;
    throw new Error(message);
  }

  if (body === null || typeof body !== 'object') {
    throw new Error('Invalid JSON response from task API');
  }

  return body as T;
}

export const tasksApi = {
  list: (projectId?: string) => {
    const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    return request<Task[]>(`/api/tasks${qs}`);
  },

  listByProject: (projectId: string) =>
    request<Task[]>(`/api/projects/${encodeURIComponent(projectId)}/tasks`),

  get: (id: string) => request<Task>(`/api/tasks/${encodeURIComponent(id)}`),

  create: (task: Task) =>
    request<Task>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(task),
    }),

  update: (id: string, updates: Partial<Omit<Task, 'id' | 'projectId'>>) =>
    request<Task>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    }),

  remove: (id: string) =>
    request<DeleteTaskResponse>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  addComment: (id: string, payload: { userId: string; text: string }) =>
    request<AddCommentResponse>(`/api/tasks/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  batchUpdate: (payload: BatchUpdatePayload) =>
    request<BatchUpdateResponse>('/api/tasks/batch', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};
