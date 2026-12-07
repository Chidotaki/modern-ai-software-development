import type { Project, Task } from '../models/types';

export interface CreateProjectResponse extends Project {
  tasks?: Task[];
}

export interface ResetDemoResponse {
  projects: Project[];
  tasks: Task[];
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
        : 'Network error while contacting the project API'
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
    throw new Error('Invalid JSON response from project API');
  }

  return body as T;
}

export const projectsApi = {
  list: () => request<Project[]>('/api/projects'),

  get: (id: string) => request<Project>(`/api/projects/${encodeURIComponent(id)}`),

  create: (project: Project, tasks?: Task[]) =>
    request<CreateProjectResponse>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(tasks !== undefined ? { ...project, tasks } : project),
    }),

  update: (id: string, updates: Partial<Omit<Project, 'id' | 'createdAt'>>) =>
    request<Project>(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    }),

  remove: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  resetDemo: () =>
    request<ResetDemoResponse>('/api/projects/reset-demo', {
      method: 'POST',
    }),
};
