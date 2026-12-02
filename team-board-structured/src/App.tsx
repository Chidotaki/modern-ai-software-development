import { useEffect, useState, type FormEvent } from 'react';
import { COLUMNS, MAX_TITLE_LENGTH, type Task, type TaskStatus } from './types';
import { loadTasks, saveTasks, validateTaskTitle } from './storage';

export function App() {
  const [tasks, setTasks] = useState<Task[]>(() => loadTasks());
  const [title, setTitle] = useState('');
  const [assignee, setAssignee] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [error, setError] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    const validationError = validateTaskTitle(title);
    if (validationError) {
      setError(validationError);
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedAssignee = assignee.trim();
    const newTask: Task = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: trimmedTitle,
      ...(trimmedAssignee ? { assignee: trimmedAssignee } : {}),
      createdAt: new Date().toISOString(),
      status,
    };

    setTasks((prev) => [...prev, newTask]);
    setTitle('');
    setAssignee('');
    setStatus('todo');
    setError(null);
  }

  function moveTask(taskId: string, nextStatus: TaskStatus) {
    setTasks((prev) =>
      prev.map((task) => (task.id === taskId ? { ...task, status: nextStatus } : task))
    );
  }

  return (
    <div className="page">
      <header className="header">
        <h1>Team Board</h1>
        <p className="subtitle">Track team tasks across To do, Doing, and Done</p>
      </header>

      <section className="create-section" aria-label="Create task">
        <form className="task-form" onSubmit={handleCreateTask} noValidate>
          <div className="form-row">
            <div className="field field-title">
              <label htmlFor="task-title">
                Title <span className="char-count">({title.trim().length}/{MAX_TITLE_LENGTH})</span>
              </label>
              <input
                id="task-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. Write PRD draft"
                aria-invalid={Boolean(error)}
              />
            </div>

            <div className="field">
              <label htmlFor="task-assignee">Assignee (optional)</label>
              <input
                id="task-assignee"
                type="text"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="e.g. Lan"
              />
            </div>

            <div className="field">
              <label htmlFor="task-status">Status</label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                {COLUMNS.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.label}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="submit-btn">
              Add Task
            </button>
          </div>

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
        </form>
      </section>

      <main className="board" aria-label="Kanban board">
        {COLUMNS.map((column) => {
          const columnTasks = tasks.filter((t) => t.status === column.id);
          return (
            <section
              key={column.id}
              className={`column ${dragOverColumn === column.id ? 'column-drag-over' : ''}`}
              aria-label={column.label}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverColumn !== column.id) {
                  setDragOverColumn(column.id);
                }
              }}
              onDragLeave={() => {
                if (dragOverColumn === column.id) {
                  setDragOverColumn(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
                setDragOverColumn(null);
                setDraggedTaskId(null);
                if (id) moveTask(id, column.id);
              }}
            >
              <div className="column-header">
                <h2>{column.label}</h2>
                <span className="count">{columnTasks.length}</span>
              </div>

              <div className="task-list">
                {columnTasks.length === 0 ? (
                  <p className="empty-state">No tasks in {column.label}</p>
                ) : (
                  columnTasks.map((task) => (
                    <article
                      key={task.id}
                      className={`task-card ${draggedTaskId === task.id ? 'task-dragging' : ''}`}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', task.id);
                        setDraggedTaskId(task.id);
                      }}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDragOverColumn(null);
                      }}
                    >
                      <h3 className="task-title">{task.title}</h3>
                      <div className="task-meta">
                        <span>Assignee: {task.assignee || 'Unassigned'}</span>
                        <span>Created: {new Date(task.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div className="task-actions">
                        {COLUMNS.filter((c) => c.id !== task.status).map((target) => (
                          <button
                            key={target.id}
                            type="button"
                            className="move-btn"
                            onClick={() => moveTask(task.id, target.id)}
                          >
                            Move to {target.label}
                          </button>
                        ))}
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}

export default App;
