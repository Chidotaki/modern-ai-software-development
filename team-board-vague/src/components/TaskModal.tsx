import { useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { Column, Member, Subtask, Task, TaskPriority, TaskStatus } from '../types';
import { Avatar } from './Avatar';

interface TaskModalProps {
  task: Task | null;
  initialStatus: TaskStatus;
  columns: Column[];
  members: Member[];
  activeActorId: string;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    assigneeId: string | null;
    dueDate: string | null;
    tags: string[];
    subtasks: Subtask[];
  }) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onAddComment?: (taskId: string, text: string) => Promise<void>;
}

export function TaskModal({
  task,
  initialStatus,
  columns,
  members,
  onClose,
  onSave,
  onDelete,
  onAddComment,
}: TaskModalProps) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? initialStatus);
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  const [assigneeId, setAssigneeId] = useState<string>(task?.assigneeId ?? '');
  const [dueDate, setDueDate] = useState<string>(task?.dueDate ?? '');
  const [tagsInput, setTagsInput] = useState<string>(task?.tags.join(', ') ?? '');
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? []);
  const [newSubtask, setNewSubtask] = useState('');
  const [commentText, setCommentText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const memberMap = new Map(members.map((m) => [m.id, m]));

  function handleAddSubtask() {
    const clean = newSubtask.trim();
    if (!clean) return;
    setSubtasks((prev) => [...prev, { id: `tmp-${Date.now()}`, title: clean, done: false }]);
    setNewSubtask('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim().replace(/^#/, '').toLowerCase())
        .filter(Boolean);

      await onSave({
        id: task?.id,
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate || null,
        tags,
        subtasks,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task');
    } finally {
      setSaving(false);
    }
  }

  async function handlePostComment() {
    if (!task || !onAddComment || !commentText.trim()) return;
    setSaving(true);
    try {
      await onAddComment(task.id, commentText.trim());
      setCommentText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post comment');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{task ? `${task.id} — Edit Task` : 'New Task'}</h2>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          {error && <div className="error-banner" style={{ margin: 0 }}>{error}</div>}

          <div className="field">
            <label htmlFor="task-title">Title</label>
            <input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Ship onboarding checklist"
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="task-desc">Description</label>
            <textarea
              id="task-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context, acceptance criteria, or links..."
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="task-status">Status</label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="task-priority">Priority</label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="task-assignee">Assignee</label>
              <select
                id="task-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="task-due">Due Date</label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="task-tags">Tags (comma-separated)</label>
            <input
              id="task-tags"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="e.g. frontend, api, bug"
            />
          </div>

          <div className="field">
            <label>Subtasks</label>
            {subtasks.length > 0 && (
              <div className="subtask-list">
                {subtasks.map((st, idx) => (
                  <div key={st.id} className="subtask-row">
                    <input
                      type="checkbox"
                      checked={st.done}
                      onChange={() =>
                        setSubtasks((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, done: !item.done } : item))
                        )
                      }
                    />
                    <span className={st.done ? 'done' : ''}>{st.title}</span>
                    <button
                      type="button"
                      onClick={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove subtask"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="inline-add">
              <input
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder="Add a subtask..."
              />
              <button type="button" className="btn" onClick={handleAddSubtask}>
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          {task && onAddComment && (
            <div className="comments-section">
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
                Comments ({task.comments.length})
              </label>
              {task.comments.map((c) => {
                const author = memberMap.get(c.authorId);
                return (
                  <div key={c.id} className="comment-item">
                    <Avatar member={author} size={28} />
                    <div className="comment-bubble">
                      <div className="comment-meta">
                        <strong>{author?.name ?? 'Team Member'}</strong>
                        <span>{new Date(c.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="comment-text">{c.text}</p>
                    </div>
                  </div>
                );
              })}
              <div className="inline-add">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handlePostComment();
                    }
                  }}
                  placeholder="Write a comment..."
                />
                <button
                  type="button"
                  className="btn"
                  disabled={saving || !commentText.trim()}
                  onClick={() => void handlePostComment()}
                >
                  Post
                </button>
              </div>
            </div>
          )}

          <div className="modal-footer" style={{ padding: '14px 0 0' }}>
            <div>
              {task && onDelete && (
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    await onDelete(task.id);
                    onClose();
                  }}
                >
                  <Trash2 size={14} /> Delete Task
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : task ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
