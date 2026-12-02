import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity as ActivityIcon, Kanban, Plus, Search, Users, X } from 'lucide-react';
import { api } from './api';
import type { BoardData, Subtask, Task, TaskPriority, TaskStatus } from './types';
import { Avatar } from './components/Avatar';
import { TaskCard } from './components/TaskCard';
import { TaskModal } from './components/TaskModal';
import { TeamModal } from './components/TeamModal';
import { ActivityDrawer } from './components/ActivityDrawer';

export function App() {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeActorId, setActiveActorId] = useState<string>('m1');
  const [search, setSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');

  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const [modalTask, setModalTask] = useState<Task | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialStatus, setModalInitialStatus] = useState<TaskStatus>('todo');
  const [teamOpen, setTeamOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);

  const loadBoard = useCallback(async () => {
    try {
      const data = await api.getBoard();
      setBoard(data);
      setError(null);
      setActiveActorId((prev) =>
        data.members.some((m) => m.id === prev) ? prev : data.members[0]?.id ?? ''
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load board');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  const memberMap = useMemo(() => {
    return new Map(board?.members.map((m) => [m.id, m]) ?? []);
  }, [board?.members]);

  const filteredTasks = useMemo(() => {
    if (!board) return [];
    const q = search.trim().toLowerCase();
    return board.tasks.filter((task) => {
      if (assigneeFilter === 'unassigned' && task.assigneeId !== null) return false;
      if (assigneeFilter !== 'all' && assigneeFilter !== 'unassigned' && task.assigneeId !== assigneeFilter) {
        return false;
      }
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${task.id} ${task.title} ${task.description} ${task.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [board, search, assigneeFilter, priorityFilter]);

  const stats = useMemo(() => {
    const tasks = board?.tasks ?? [];
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'done').length;
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, inProgress, pct };
  }, [board?.tasks]);

  function openNewTask(status: TaskStatus = 'todo') {
    setModalTask(null);
    setModalInitialStatus(status);
    setModalOpen(true);
  }

  function openEditTask(task: Task) {
    setModalTask(task);
    setModalInitialStatus(task.status);
    setModalOpen(true);
  }

  async function handleSaveTask(payload: {
    id?: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    assigneeId: string | null;
    dueDate: string | null;
    tags: string[];
    subtasks: Subtask[];
  }) {
    if (payload.id) {
      await api.updateTask(payload.id, { ...payload, actorId: activeActorId });
    } else {
      await api.createTask({ ...payload, actorId: activeActorId });
    }
    await loadBoard();
  }

  async function handleDeleteTask(id: string) {
    await api.deleteTask(id, activeActorId);
    await loadBoard();
  }

  async function handleAddComment(taskId: string, text: string) {
    await api.addComment(taskId, activeActorId, text);
    const updated = await api.getBoard();
    setBoard(updated);
    const refreshedTask = updated.tasks.find((t) => t.id === taskId) ?? null;
    setModalTask(refreshedTask);
  }

  async function handleDropOnColumn(targetStatus: TaskStatus, taskIdFromEvent?: string) {
    const taskId = taskIdFromEvent || draggingTaskId;
    setDragOverColumn(null);
    setDraggingTaskId(null);
    if (!taskId) return;

    const existing = board?.tasks.find((t) => t.id === taskId);
    if (!existing || existing.status === targetStatus) return;

    try {
      await api.moveTask(taskId, targetStatus, undefined, activeActorId);
      await loadBoard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to move task');
    }
  }

  const hasActiveFilters = Boolean(search.trim() || assigneeFilter !== 'all' || priorityFilter !== 'all');

  if (loading && !board) {
    return (
      <div className="app-shell" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <p style={{ color: 'var(--text-muted)' }}>Loading PulseBoard...</p>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Kanban size={20} />
          </div>
          <div>
            <h1>PulseBoard</h1>
            <div className="brand-sub">Team Task &amp; Sprint Workspace</div>
          </div>
        </div>

        <div className="topbar-stats">
          <span className="stat-pill">
            <strong>{stats.total}</strong> tasks
          </span>
          <span className="stat-pill">
            <strong>{stats.inProgress}</strong> active
          </span>
          <span className="stat-pill">
            <strong>{stats.pct}%</strong> done
          </span>
        </div>

        <div className="topbar-actions">
          <label className="actor-picker" title="Acting as team member">
            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Acting as:</span>
            <select
              value={activeActorId}
              onChange={(e) => setActiveActorId(e.target.value)}
              aria-label="Acting as team member"
            >
              {board?.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>

          <button type="button" className="btn" onClick={() => setTeamOpen(true)}>
            <Users size={15} /> Team ({board?.members.length ?? 0})
          </button>

          <button type="button" className="btn" onClick={() => setActivityOpen(true)}>
            <ActivityIcon size={15} /> Activity
          </button>

          <button type="button" className="btn btn-primary" onClick={() => openNewTask('todo')}>
            <Plus size={15} /> New Task
          </button>
        </div>
      </header>

      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button type="button" className="btn btn-icon" onClick={() => setError(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      <section className="toolbar">
        <div className="search-box">
          <Search size={15} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by ID, title, tag..."
            aria-label="Search tasks"
          />
        </div>

        <div className="filter-group">
          <div className="assignee-filters">
            <button
              type="button"
              className={`filter-chip ${assigneeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setAssigneeFilter('all')}
            >
              All
            </button>
            {board?.members.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`filter-chip ${assigneeFilter === m.id ? 'active' : ''}`}
                onClick={() => setAssigneeFilter(assigneeFilter === m.id ? 'all' : m.id)}
                title={`Filter by ${m.name}`}
              >
                <Avatar member={m} size={18} />
                {m.name.split(' ')[0]}
              </button>
            ))}
            <button
              type="button"
              className={`filter-chip ${assigneeFilter === 'unassigned' ? 'active' : ''}`}
              onClick={() =>
                setAssigneeFilter(assigneeFilter === 'unassigned' ? 'all' : 'unassigned')
              }
            >
              Unassigned
            </button>
          </div>

          <select
            className="select-sm"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              className="btn"
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => {
                setSearch('');
                setAssigneeFilter('all');
                setPriorityFilter('all');
              }}
            >
              Clear
            </button>
          )}
        </div>
      </section>

      <main className="board-grid">
        {board?.columns.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.id);
          return (
            <section
              key={col.id}
              className={`column ${dragOverColumn === col.id ? 'drag-over' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverColumn !== col.id) setDragOverColumn(col.id);
              }}
              onDragLeave={() => {
                if (dragOverColumn === col.id) setDragOverColumn(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const droppedId = e.dataTransfer.getData('text/plain');
                void handleDropOnColumn(col.id, droppedId);
              }}
            >
              <div className="column-header">
                <div className="column-title-wrap">
                  <span className="column-dot" style={{ background: col.color }} />
                  <h2 className="column-title">{col.title}</h2>
                  <span className="column-count">{colTasks.length}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-icon"
                  title={`Add task to ${col.title}`}
                  onClick={() => openNewTask(col.id)}
                >
                  <Plus size={15} />
                </button>
              </div>

              <div className="column-list">
                {colTasks.length === 0 ? (
                  <div className="empty-column">Drop a task here or click +</div>
                ) : (
                  colTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      assignee={task.assigneeId ? memberMap.get(task.assigneeId) : null}
                      isDragging={draggingTaskId === task.id}
                      onDragStart={(id) => setDraggingTaskId(id)}
                      onDragEnd={() => {
                        setDraggingTaskId(null);
                        setDragOverColumn(null);
                      }}
                      onClick={openEditTask}
                    />
                  ))
                )}
              </div>
            </section>
          );
        })}
      </main>

      {modalOpen && board && (
        <TaskModal
          task={modalTask}
          initialStatus={modalInitialStatus}
          columns={board.columns}
          members={board.members}
          activeActorId={activeActorId}
          onClose={() => setModalOpen(false)}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
          onAddComment={handleAddComment}
        />
      )}

      {teamOpen && board && (
        <TeamModal
          members={board.members}
          onClose={() => setTeamOpen(false)}
          onAddMember={async (payload) => {
            await api.addMember(payload);
            await loadBoard();
          }}
          onDeleteMember={async (id) => {
            await api.deleteMember(id);
            await loadBoard();
          }}
        />
      )}

      {activityOpen && board && (
        <ActivityDrawer
          activities={board.activities}
          members={board.members}
          onClose={() => setActivityOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
