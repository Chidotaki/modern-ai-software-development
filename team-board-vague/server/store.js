import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const COLUMNS = [
  { id: 'todo', title: 'To Do', color: '#64748b' },
  { id: 'in_progress', title: 'In Progress', color: '#3b82f6' },
  { id: 'review', title: 'In Review', color: '#f59e0b' },
  { id: 'done', title: 'Done', color: '#10b981' },
];

export const VALID_STATUSES = new Set(COLUMNS.map((c) => c.id));
export const VALID_PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);

function createSeedData() {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const addDays = (days) => {
    const d = new Date(Date.now() + days * 86400000);
    return d.toISOString().slice(0, 10);
  };

  const members = [
    { id: 'm1', name: 'Maya Lin', role: 'Product Lead', color: '#6366f1' },
    { id: 'm2', name: 'Alex Rivera', role: 'Frontend Eng', color: '#0ea5e9' },
    { id: 'm3', name: 'Samir Patel', role: 'Backend Eng', color: '#10b981' },
    { id: 'm4', name: 'Chloe Kim', role: 'Designer', color: '#f43f5e' },
  ];

  const tasks = [
    {
      id: 'TSK-1',
      title: 'Design sprint planning & Q4 roadmap',
      description: 'Align on core deliverables for the upcoming release and finalize milestone dates.',
      status: 'done',
      priority: 'high',
      assigneeId: 'm1',
      tags: ['planning', 'roadmap'],
      dueDate: addDays(-1),
      subtasks: [
        { id: 'st-1', title: 'Draft milestone timeline', done: true },
        { id: 'st-2', title: 'Review scope with engineering', done: true },
      ],
      comments: [
        {
          id: 'c-1',
          authorId: 'm2',
          text: 'Looks solid! Frontend estimates are updated.',
          createdAt: now,
        },
      ],
      order: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'TSK-2',
      title: 'Implement role-based permissions API',
      description: 'Add middleware checks for admin, editor, and viewer roles across board endpoints.',
      status: 'in_progress',
      priority: 'urgent',
      assigneeId: 'm3',
      tags: ['backend', 'security'],
      dueDate: addDays(2),
      subtasks: [
        { id: 'st-3', title: 'Define role matrix', done: true },
        { id: 'st-4', title: 'Add route guards', done: false },
        { id: 'st-5', title: 'Write integration tests', done: false },
      ],
      comments: [],
      order: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'TSK-3',
      title: 'Refine card drag-and-drop micro-interactions',
      description: 'Ensure smooth drop indicators and keyboard accessibility for moving cards between columns.',
      status: 'review',
      priority: 'medium',
      assigneeId: 'm2',
      tags: ['ui', 'accessibility'],
      dueDate: addDays(1),
      subtasks: [
        { id: 'st-6', title: 'Add column highlight on dragover', done: true },
        { id: 'st-7', title: 'Test keyboard move fallback', done: true },
      ],
      comments: [],
      order: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'TSK-4',
      title: 'Audit mobile responsive breakpoints',
      description: 'Verify board columns stack or scroll cleanly on 375px and 768px viewports.',
      status: 'todo',
      priority: 'medium',
      assigneeId: 'm4',
      tags: ['design', 'responsive'],
      dueDate: addDays(4),
      subtasks: [],
      comments: [],
      order: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'TSK-5',
      title: 'Set up automated nightly database backups',
      description: 'Configure scheduled snapshots with 14-day retention and Slack alert on failure.',
      status: 'todo',
      priority: 'low',
      assigneeId: null,
      tags: ['infra'],
      dueDate: addDays(7),
      subtasks: [],
      comments: [],
      order: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const activities = [
    {
      id: 'act-1',
      taskId: 'TSK-1',
      actorId: 'm1',
      action: `created ${tasks[0].id} and marked it Done`,
      timestamp: `${today}T09:00:00.000Z`,
    },
    {
      id: 'act-2',
      taskId: 'TSK-2',
      actorId: 'm3',
      action: 'moved TSK-2 to In Progress',
      timestamp: now,
    },
  ];

  return {
    nextTaskNumber: 6,
    members,
    tasks,
    activities,
  };
}

export function createStore(filePath) {
  let state;

  function load() {
    if (filePath && fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      state = JSON.parse(raw);
    } else {
      state = createSeedData();
      save();
    }
  }

  function save() {
    if (!filePath) return;
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(state, null, 2), 'utf-8');
  }

  function recordActivity(taskId, actorId, action) {
    state.activities.unshift({
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      taskId,
      actorId: actorId || null,
      action,
      timestamp: new Date().toISOString(),
    });
    if (state.activities.length > 50) {
      state.activities.length = 50;
    }
  }

  function normalizeColumnOrders(status) {
    const colTasks = state.tasks
      .filter((t) => t.status === status)
      .sort((a, b) => a.order - b.order);
    colTasks.forEach((t, idx) => {
      t.order = idx;
    });
  }

  load();

  return {
    getBoard() {
      return {
        columns: COLUMNS,
        members: state.members,
        tasks: [...state.tasks].sort((a, b) => a.order - b.order),
        activities: state.activities,
      };
    },

    createTask(payload) {
      const title = typeof payload.title === 'string' ? payload.title.trim() : '';
      if (!title) {
        const err = new Error('Task title is required');
        err.statusCode = 400;
        throw err;
      }

      const status = VALID_STATUSES.has(payload.status) ? payload.status : 'todo';
      const priority = VALID_PRIORITIES.has(payload.priority) ? payload.priority : 'medium';
      const now = new Date().toISOString();
      const id = `TSK-${state.nextTaskNumber++}`;

      const colCount = state.tasks.filter((t) => t.status === status).length;
      const subtasks = Array.isArray(payload.subtasks)
        ? payload.subtasks
            .filter((s) => s && typeof s.title === 'string' && s.title.trim())
            .map((s) => ({
              id: s.id || `st-${crypto.randomUUID().slice(0, 8)}`,
              title: s.title.trim(),
              done: Boolean(s.done),
            }))
        : [];

      const tags = Array.isArray(payload.tags)
        ? [...new Set(payload.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))]
        : [];

      const task = {
        id,
        title,
        description: typeof payload.description === 'string' ? payload.description.trim() : '',
        status,
        priority,
        assigneeId: payload.assigneeId || null,
        tags,
        dueDate: payload.dueDate || null,
        subtasks,
        comments: [],
        order: colCount,
        createdAt: now,
        updatedAt: now,
      };

      state.tasks.push(task);
      recordActivity(id, payload.actorId || task.assigneeId, `created ${id}: "${title}"`);
      save();
      return task;
    },

    updateTask(id, patch) {
      const task = state.tasks.find((t) => t.id === id);
      if (!task) {
        const err = new Error(`Task ${id} not found`);
        err.statusCode = 404;
        throw err;
      }

      if (patch.title !== undefined) {
        const title = String(patch.title).trim();
        if (!title) {
          const err = new Error('Task title cannot be empty');
          err.statusCode = 400;
          throw err;
        }
        task.title = title;
      }
      if (patch.description !== undefined) {
        task.description = String(patch.description).trim();
      }
      if (patch.priority !== undefined && VALID_PRIORITIES.has(patch.priority)) {
        task.priority = patch.priority;
      }
      if (patch.assigneeId !== undefined) {
        task.assigneeId = patch.assigneeId || null;
      }
      if (patch.dueDate !== undefined) {
        task.dueDate = patch.dueDate || null;
      }
      if (Array.isArray(patch.tags)) {
        task.tags = [...new Set(patch.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))];
      }
      if (Array.isArray(patch.subtasks)) {
        task.subtasks = patch.subtasks
          .filter((s) => s && typeof s.title === 'string' && s.title.trim())
          .map((s) => ({
            id: s.id || `st-${crypto.randomUUID().slice(0, 8)}`,
            title: s.title.trim(),
            done: Boolean(s.done),
          }));
      }

      const prevStatus = task.status;
      if (patch.status !== undefined && VALID_STATUSES.has(patch.status) && patch.status !== prevStatus) {
        task.status = patch.status;
        task.order = state.tasks.filter((t) => t.status === patch.status && t.id !== id).length;
        normalizeColumnOrders(prevStatus);
        const colTitle = COLUMNS.find((c) => c.id === patch.status)?.title || patch.status;
        recordActivity(id, patch.actorId || task.assigneeId, `moved ${id} to ${colTitle}`);
      } else {
        recordActivity(id, patch.actorId || task.assigneeId, `updated ${id}`);
      }

      task.updatedAt = new Date().toISOString();
      save();
      return task;
    },

    moveTask(id, targetStatus, targetOrder, actorId) {
      const task = state.tasks.find((t) => t.id === id);
      if (!task) {
        const err = new Error(`Task ${id} not found`);
        err.statusCode = 404;
        throw err;
      }
      if (!VALID_STATUSES.has(targetStatus)) {
        const err = new Error(`Invalid status: ${targetStatus}`);
        err.statusCode = 400;
        throw err;
      }

      const prevStatus = task.status;
      task.status = targetStatus;
      task.updatedAt = new Date().toISOString();

      const othersInTarget = state.tasks
        .filter((t) => t.status === targetStatus && t.id !== id)
        .sort((a, b) => a.order - b.order);

      const insertAt =
        typeof targetOrder === 'number' && Number.isFinite(targetOrder)
          ? Math.max(0, Math.min(targetOrder, othersInTarget.length))
          : othersInTarget.length;

      othersInTarget.splice(insertAt, 0, task);
      othersInTarget.forEach((t, idx) => {
        t.order = idx;
      });

      if (prevStatus !== targetStatus) {
        normalizeColumnOrders(prevStatus);
        const colTitle = COLUMNS.find((c) => c.id === targetStatus)?.title || targetStatus;
        recordActivity(id, actorId || task.assigneeId, `moved ${id} to ${colTitle}`);
      }

      save();
      return task;
    },

    deleteTask(id, actorId) {
      const idx = state.tasks.findIndex((t) => t.id === id);
      if (idx === -1) {
        const err = new Error(`Task ${id} not found`);
        err.statusCode = 404;
        throw err;
      }
      const [removed] = state.tasks.splice(idx, 1);
      normalizeColumnOrders(removed.status);
      recordActivity(id, actorId || removed.assigneeId, `deleted ${id}`);
      save();
      return { deleted: true, id };
    },

    addComment(taskId, { authorId, text }) {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) {
        const err = new Error(`Task ${taskId} not found`);
        err.statusCode = 404;
        throw err;
      }
      const cleanText = typeof text === 'string' ? text.trim() : '';
      if (!cleanText) {
        const err = new Error('Comment text is required');
        err.statusCode = 400;
        throw err;
      }
      const comment = {
        id: `c-${crypto.randomUUID().slice(0, 8)}`,
        authorId: authorId || state.members[0]?.id || 'm1',
        text: cleanText,
        createdAt: new Date().toISOString(),
      };
      task.comments.push(comment);
      task.updatedAt = new Date().toISOString();
      recordActivity(taskId, comment.authorId, `commented on ${taskId}`);
      save();
      return comment;
    },

    addMember({ name, role, color }) {
      const cleanName = typeof name === 'string' ? name.trim() : '';
      if (!cleanName) {
        const err = new Error('Member name is required');
        err.statusCode = 400;
        throw err;
      }
      const member = {
        id: `m-${crypto.randomUUID().slice(0, 6)}`,
        name: cleanName,
        role: typeof role === 'string' && role.trim() ? role.trim() : 'Contributor',
        color: typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#8b5cf6',
      };
      state.members.push(member);
      recordActivity(null, member.id, `joined the team as ${member.role}`);
      save();
      return member;
    },

    deleteMember(id) {
      const idx = state.members.findIndex((m) => m.id === id);
      if (idx === -1) {
        const err = new Error(`Member ${id} not found`);
        err.statusCode = 404;
        throw err;
      }
      const [removed] = state.members.splice(idx, 1);
      for (const task of state.tasks) {
        if (task.assigneeId === id) {
          task.assigneeId = null;
        }
      }
      recordActivity(null, null, `removed ${removed.name} from the team`);
      save();
      return { deleted: true, id };
    },
  };
}
