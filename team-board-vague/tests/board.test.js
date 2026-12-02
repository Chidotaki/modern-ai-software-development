import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStore } from '../server/store.js';
import { createApp } from '../server/app.js';

function setupTempServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulseboard-test-'));
  const dataFile = path.join(tmpDir, 'board.json');
  const store = createStore(dataFile);
  const app = createApp(store);
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    dataFile,
    cleanup: () => {
      server.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test('GET /api/board returns seeded columns, members, tasks, and activities', async () => {
  const ctx = setupTempServer();
  try {
    const res = await fetch(`${ctx.baseUrl}/api/board`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.columns.length, 4);
    assert.ok(body.members.length >= 4);
    assert.ok(body.tasks.length >= 5);
    assert.ok(Array.isArray(body.activities));
  } finally {
    ctx.cleanup();
  }
});

test('Task CRUD, move, comment, and persistence work end-to-end', async () => {
  const ctx = setupTempServer();
  try {
    // Create task
    const createRes = await fetch(`${ctx.baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Write release notes',
        description: 'Summarize v1.0 features',
        status: 'todo',
        priority: 'high',
        assigneeId: 'm1',
        tags: ['docs', 'release'],
        subtasks: [{ title: 'Draft highlights', done: false }],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.match(created.id, /^TSK-\d+$/);
    assert.equal(created.title, 'Write release notes');
    assert.equal(created.subtasks.length, 1);

    // Move task to in_progress
    const moveRes = await fetch(`${ctx.baseUrl}/api/tasks/${created.id}/move`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'in_progress', order: 0, actorId: 'm1' }),
    });
    assert.equal(moveRes.status, 200);
    const moved = await moveRes.json();
    assert.equal(moved.status, 'in_progress');
    assert.equal(moved.order, 0);

    // Add comment
    const commentRes = await fetch(`${ctx.baseUrl}/api/tasks/${created.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorId: 'm2', text: 'Reviewed draft!' }),
    });
    assert.equal(commentRes.status, 201);
    const comment = await commentRes.json();
    assert.equal(comment.text, 'Reviewed draft!');

    // Verify persisted on disk
    const persisted = JSON.parse(fs.readFileSync(ctx.dataFile, 'utf-8'));
    const savedTask = persisted.tasks.find((t) => t.id === created.id);
    assert.ok(savedTask);
    assert.equal(savedTask.status, 'in_progress');
    assert.equal(savedTask.comments.length, 1);

    // Delete task
    const delRes = await fetch(`${ctx.baseUrl}/api/tasks/${created.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
    const delBody = await delRes.json();
    assert.equal(delBody.deleted, true);
  } finally {
    ctx.cleanup();
  }
});

test('Member creation and deletion unassigns tasks cleanly', async () => {
  const ctx = setupTempServer();
  try {
    const addRes = await fetch(`${ctx.baseUrl}/api/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Jordan Lee', role: 'QA', color: '#14b8a6' }),
    });
    assert.equal(addRes.status, 201);
    const member = await addRes.json();

    const taskRes = await fetch(`${ctx.baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Verify regression suite', assigneeId: member.id }),
    });
    const task = await taskRes.json();
    assert.equal(task.assigneeId, member.id);

    const delRes = await fetch(`${ctx.baseUrl}/api/members/${member.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);

    const boardRes = await fetch(`${ctx.baseUrl}/api/board`);
    const board = await boardRes.json();
    const updatedTask = board.tasks.find((t) => t.id === task.id);
    assert.equal(updatedTask.assigneeId, null);
  } finally {
    ctx.cleanup();
  }
});
