import type { Project } from '../models/types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `API request failed (${res.status})`;
    throw new Error(message);
  }

  return body as T;
}

export const projectsApi = {
  list: () => request<Project[]>('/api/projects'),

  get: (id: string) => request<Project>(`/api/projects/${encodeURIComponent(id)}`),

  create: (project: Project) =>
    request<Project>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(project),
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
    request<Project[]>('/api/projects/reset-demo', {
      method: 'POST',
    }),
};
