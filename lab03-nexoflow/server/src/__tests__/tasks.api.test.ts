import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';

const rootDir = path.resolve(__dirname, '../../..');
const serverDir = path.join(rootDir, 'server');
const prismaBin = path.join(rootDir, 'node_modules', 'prisma', 'build', 'index.js');

const tmpDbPath = path.join(
  os.tmpdir(),
  `nexoflow-lab04-test-${process.pid}-${Date.now()}.db`
);
const dbUrl = `file:${tmpDbPath.replace(/\\/g, '/')}`;

let server: Server;
let baseUrl = '';
let disconnectPrisma: (() => Promise<void>) | null = null;
let authCookie = '';
const previousDatabaseUrl = process.env.DATABASE_URL;

async function api(method: string, urlPath: string, body?: unknown) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authCookie) headers['Cookie'] = authCookie;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, body: json, headers: res.headers };
}

describe('Backend Task & Transaction API Integration (Lab 04)', () => {
  beforeAll(async () => {
    // Set isolated absolute DATABASE_URL BEFORE importing any Prisma-dependent modules
    process.env.DATABASE_URL = dbUrl;

    execFileSync(process.execPath, [prismaBin, 'migrate', 'deploy'], {
      cwd: serverDir,
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: 'pipe',
    });

    const { createApp } = await import('../app.js');
    const { prisma } = await import('../lib/prisma.js');
    disconnectPrisma = () => prisma.$disconnect();

    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    // Authenticate a dedicated test owner for isolated integration tests
    const regRes = await api('POST', '/api/auth/register', {
      name: 'Integration Test Owner',
      email: 'int-owner@nexoflow.test',
      password: 'TestPassword123!',
    });
    expect(regRes.status).toBe(201);
    const setCookie = regRes.headers.get('set-cookie') || '';
    authCookie = setCookie.split(';')[0] || '';
    expect(authCookie).toContain('nexoflow_session=');

    // Seed one isolated test project inside the temporary test DB
    const projRes = await api('POST', '/api/projects', {
      id: 'proj-int-test',
      code: 'INT',
      name: 'Integration Test Project',
      description: 'Isolated Lab 04 test project',
      industry: 'Tech',
      templateId: 'tpl-blank',
      status: 'active',
      health: 'on_track',
      startDate: '2026-11-01',
      endDate: '2026-12-15',
      managerId: 'u-huong',
      memberIds: ['u-huong', 'u-lan'],
      color: '#4f46e5',
      phases: [
        { id: 'ph-int-1', projectId: 'proj-int-test', name: 'Phase 1', order: 1, color: '#4f46e5' },
      ],
      createdAt: '2026-11-01',
    });
    expect(projRes.status).toBe(201);
  });

  afterAll(async () => {
    try {
      if (server) {
        await new Promise<void>((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve()))
        );
      }
    } finally {
      try {
        if (disconnectPrisma) {
          await disconnectPrisma();
        }
      } finally {
        for (const file of [
          tmpDbPath,
          `${tmpDbPath}-journal`,
          `${tmpDbPath}-wal`,
          `${tmpDbPath}-shm`,
        ]) {
          if (fs.existsSync(file)) {
            try {
              fs.unlinkSync(file);
            } catch (err) {
              console.warn(
                `Failed to remove temporary test database file "${file}":`,
                err instanceof Error ? err.message : err
              );
            }
          }
        }
        if (previousDatabaseUrl === undefined) {
          delete process.env.DATABASE_URL;
        } else {
          process.env.DATABASE_URL = previousDatabaseUrl;
        }
      }
    }
  });

  it('IT-01: POST /api/tasks creates and persists a task in SQLite', async () => {
    const created = await api('POST', '/api/tasks', {
      id: 't-int-1',
      code: 'INT-101',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: 'Initial Integration Task',
      startDate: '2026-11-02',
      dueDate: '2026-11-05',
      estimatedHours: 6,
    });
    expect(created.status).toBe(201);
    expect(created.body.id).toBe('t-int-1');

    const fetched = await api('GET', '/api/tasks/t-int-1');
    expect(fetched.status).toBe(200);
    expect(fetched.body.title).toBe('Initial Integration Task');
  });

  it('IT-02: POST /api/tasks rejects invalid payloads (400) and duplicate project task codes (409)', async () => {
    const seed = await api('POST', '/api/tasks', {
      id: 't-dup-seed',
      code: 'INT-102-DUP',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: 'Duplicate Code Seed Task',
      startDate: '2026-11-02',
      dueDate: '2026-11-05',
    });
    expect(seed.status).toBe(201);

    const invalid = await api('POST', '/api/tasks', {
      code: 'INT-102',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: '   ',
      startDate: '2026-11-02',
      dueDate: '2026-11-05',
    });
    expect(invalid.status).toBe(400);
    expect(typeof invalid.body.error).toBe('string');

    const dup = await api('POST', '/api/tasks', {
      code: 'INT-102-DUP',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: 'Duplicate Code Task',
      startDate: '2026-11-02',
      dueDate: '2026-11-05',
    });
    expect(dup.status).toBe(409);
    expect(typeof dup.body.error).toBe('string');
  });

  it('IT-03: PUT /api/tasks/:id updates and persists task fields and returns 404 for nonexistent ID', async () => {
    const seed = await api('POST', '/api/tasks', {
      id: 't-upd-1',
      code: 'INT-103',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: 'Task Before Update',
      startDate: '2026-11-02',
      dueDate: '2026-11-05',
    });
    expect(seed.status).toBe(201);

    const updated = await api('PUT', '/api/tasks/t-upd-1', {
      title: 'Updated Integration Task',
      status: 'in_progress',
      progress: 40,
    });
    expect(updated.status).toBe(200);
    expect(updated.body.title).toBe('Updated Integration Task');
    expect(updated.body.progress).toBe(40);

    const missing = await api('PUT', '/api/tasks/t-nonexistent', { title: 'Nope' });
    expect(missing.status).toBe(404);
    expect(typeof missing.body.error).toBe('string');
  });

  it('IT-04: DELETE /api/tasks/:id recursively deletes multi-level descendants (parent -> child -> grandchild)', async () => {
    await api('POST', '/api/tasks', {
      id: 't-tree-parent',
      code: 'INT-201',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: 'Tree Parent',
      startDate: '2026-11-02',
      dueDate: '2026-11-06',
    });
    await api('POST', '/api/tasks', {
      id: 't-tree-child',
      code: 'INT-201.1',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      parentId: 't-tree-parent',
      title: 'Tree Child',
      startDate: '2026-11-02',
      dueDate: '2026-11-04',
    });
    await api('POST', '/api/tasks', {
      id: 't-tree-grand',
      code: 'INT-201.1.1',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      parentId: 't-tree-child',
      title: 'Tree Grandchild',
      startDate: '2026-11-02',
      dueDate: '2026-11-03',
    });

    const del = await api('DELETE', '/api/tasks/t-tree-parent');
    expect(del.status).toBe(200);
    expect(del.body.deletedIds).toHaveLength(3);
    expect((await api('GET', '/api/tasks/t-tree-grand')).status).toBe(404);
  });

  it('IT-05: DELETE /api/tasks/:id cleans removed task IDs from predecessorIds on surviving tasks', async () => {
    await api('POST', '/api/tasks', {
      id: 't-dep-src',
      code: 'INT-301',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: 'Dependency Source',
      startDate: '2026-11-02',
      dueDate: '2026-11-04',
    });
    await api('POST', '/api/tasks', {
      id: 't-dep-dst',
      code: 'INT-302',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: 'Dependency Target',
      startDate: '2026-11-05',
      dueDate: '2026-11-07',
      predecessorIds: ['t-dep-src'],
    });

    const del = await api('DELETE', '/api/tasks/t-dep-src');
    expect(del.status).toBe(200);

    const surviving = await api('GET', '/api/tasks/t-dep-dst');
    expect(surviving.status).toBe(200);
    expect(surviving.body.predecessorIds).toEqual([]);
  });

  it('IT-06: true mid-transaction SQLite rollback reverts Project and Task #1 when Task #2 hits P2002', async () => {
    // Seed a dedicated existing task PK so IT-06 is completely independent of IT-01
    const existing = await api('POST', '/api/tasks', {
      id: 't-rbk-existing',
      code: 'INT-106',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: 'Pre-existing PK Collision Target',
      startDate: '2026-11-02',
      dueDate: '2026-11-05',
    });
    expect(existing.status).toBe(201);

    // Task #1 is valid and writes inside tx; Task #2 reuses existing PK 't-rbk-existing'
    // so validation passes within the new project, then SQLite throws P2002 mid-transaction.
    const res = await api('POST', '/api/projects', {
      id: 'proj-rollback-test',
      code: 'RBK',
      name: 'Should Rollback Project',
      description: 'Mid-transaction rollback test',
      industry: 'Tech',
      templateId: 'tpl-blank',
      status: 'active',
      health: 'on_track',
      startDate: '2026-11-01',
      endDate: '2026-12-01',
      managerId: 'u-huong',
      memberIds: ['u-huong'],
      color: '#4f46e5',
      phases: [
        { id: 'ph-rbk-1', projectId: 'proj-rollback-test', name: 'Phase 1', order: 1, color: '#4f46e5' },
      ],
      tasks: [
        {
          id: 't-rbk-1',
          code: 'RBK-101',
          projectId: 'proj-rollback-test',
          phaseId: 'ph-rbk-1',
          title: 'First Task Written Before Failure',
          startDate: '2026-11-02',
          dueDate: '2026-11-04',
        },
        {
          id: 't-rbk-existing', // collides with existing PK in SQLite mid-transaction!
          code: 'RBK-102',
          projectId: 'proj-rollback-test',
          phaseId: 'ph-rbk-1',
          title: 'Colliding PK Task',
          startDate: '2026-11-05',
          dueDate: '2026-11-06',
        },
      ],
    });

    expect(res.status).toBe(409);
    // Confirm both the newly written Project and Task #1 were rolled back in SQLite
    expect((await api('GET', '/api/projects/proj-rollback-test')).status).toBe(404);
    expect((await api('GET', '/api/tasks/t-rbk-1')).status).toBe(404);
  });

  it('IT-07: PUT /api/tasks/:id rejects circular Finish-to-Start dependencies (400)', async () => {
    await api('POST', '/api/tasks', {
      id: 't-cyc-a',
      code: 'INT-401',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: 'Cycle A',
      startDate: '2026-11-02',
      dueDate: '2026-11-04',
    });
    await api('POST', '/api/tasks', {
      id: 't-cyc-b',
      code: 'INT-402',
      projectId: 'proj-int-test',
      phaseId: 'ph-int-1',
      title: 'Cycle B',
      startDate: '2026-11-05',
      dueDate: '2026-11-07',
      predecessorIds: ['t-cyc-a'],
    });

    const circular = await api('PUT', '/api/tasks/t-cyc-a', {
      predecessorIds: ['t-cyc-b'],
    });
    expect(circular.status).toBe(400);
    expect(typeof circular.body.error).toBe('string');
  });
});
