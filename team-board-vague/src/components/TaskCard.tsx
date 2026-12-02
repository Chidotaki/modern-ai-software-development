import { Calendar, CheckSquare, MessageSquare } from 'lucide-react';
import type { Member, Task } from '../types';
import { Avatar } from './Avatar';

interface TaskCardProps {
  task: Task;
  assignee?: Member | null;
  isDragging: boolean;
  onDragStart: (taskId: string) => void;
  onDragEnd: () => void;
  onClick: (task: Task) => void;
}

export function TaskCard({
  task,
  assignee,
  isDragging,
  onDragStart,
  onDragEnd,
  onClick,
}: TaskCardProps) {
  const doneSubtasks = task.subtasks.filter((s) => s.done).length;
  const today = new Date().toISOString().slice(0, 10);
  const isOverdue = Boolean(task.dueDate && task.dueDate < today && task.status !== 'done');

  return (
    <article
      className={`task-card ${isDragging ? 'dragging' : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart(task.id);
      }}
      onDragEnd={onDragEnd}
      onClick={() => onClick(task)}
    >
      <div className="task-card-top">
        <span className="task-id">{task.id}</span>
        <span className={`priority-badge priority-${task.priority}`}>{task.priority}</span>
      </div>

      <h3 className="task-title">{task.title}</h3>

      {task.tags.length > 0 && (
        <div className="task-tags">
          {task.tags.map((tag) => (
            <span key={tag} className="tag-chip">
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="task-card-footer">
        <div className="task-meta">
          {task.subtasks.length > 0 && (
            <span className="meta-item" title="Subtasks">
              <CheckSquare size={13} />
              {doneSubtasks}/{task.subtasks.length}
            </span>
          )}
          {task.comments.length > 0 && (
            <span className="meta-item" title="Comments">
              <MessageSquare size={13} />
              {task.comments.length}
            </span>
          )}
          {task.dueDate && (
            <span className={`meta-item ${isOverdue ? 'overdue' : ''}`} title="Due date">
              <Calendar size={13} />
              {task.dueDate}
            </span>
          )}
        </div>
        <Avatar member={assignee} size={24} />
      </div>
    </article>
  );
}
