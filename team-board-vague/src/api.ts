import type { BoardData, Comment, Member, Task, TaskPriority, TaskStatus } from './types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getBoard: () => request<BoardData>('/api/board'),

  createTask: (payload: {
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    assigneeId?: string | null;
    tags?: string[];
    dueDate?: string | null;
    subtasks?: { title: string; done: boolean }[];
    actorId?: string;
  }) =>
    request<Task>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTask: (
    id: string,
    patch: Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'comments'>> & { actorId?: string }
  ) =>
    request<Task>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  moveTask: (id: string, status: TaskStatus, order?: number, actorId?: string) =>
    request<Task>(`/api/tasks/${encodeURIComponent(id)}/move`, {
      method: 'POST',
      body: JSON.stringify({ status, order, actorId }),
    }),

  deleteTask: (id: string, actorId?: string) =>
    request<{ deleted: boolean; id: string }>(
      `/api/tasks/${encodeURIComponent(id)}${actorId ? `?actorId=${encodeURIComponent(actorId)}` : ''}`,
      { method: 'DELETE' }
    ),

  addComment: (taskId: string, authorId: string, text: string) =>
    request<Comment>(`/api/tasks/${encodeURIComponent(taskId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ authorId, text }),
    }),

  addMember: (payload: { name: string; role: string; color: string }) =>
    request<Member>('/api/members', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteMember: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/members/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
