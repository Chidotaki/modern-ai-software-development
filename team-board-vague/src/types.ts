export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Column {
  id: TaskStatus;
  title: string;
  color: string;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  color: string;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Comment {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  tags: string[];
  dueDate: string | null;
  subtasks: Subtask[];
  comments: Comment[];
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  taskId: string | null;
  actorId: string | null;
  action: string;
  timestamp: string;
}

export interface BoardData {
  columns: Column[];
  members: Member[];
  tasks: Task[];
  activities: Activity[];
}
