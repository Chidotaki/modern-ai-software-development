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
  `nexoflow-lab07-sec-${process.pid}-${Date.now()}.db`
);
const dbUrl = `file:${tmpDbPath.replace(/\\/g, '/')}`;

let server: Server;
let baseUrl = '';
let disconnectPrisma: (() => Promise<void>) | null = null;
let cookieA = '';
let cookieB = '';
let userAProjectId = 'proj-sec-a';
let userATaskId = 't-sec-a-1';

async function req(
  method: string,
  urlPath: string,
  options?: { body?: unknown; cookie?: string }
) {
  const headers: Record<string, string> = {};
  if (options?.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options?.cookie) headers['Cookie'] = options.cookie;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, body: json, headers: res.headers };
}

describe('Security Essentials – Auth, Ownership & Hardening (Lab 07)', () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = dbUrl;
    process.env.ALLOW_DEMO_RESET = 'false';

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

    // Register User A and create one owned project + task
    const regA = await req('POST', '/api/auth/register', {
      body: {
        name: 'Alice Owner',
        email: 'alice@nexoflow.test',
        password: 'AlicePassword123!',
      },
    });
    expect(regA.status).toBe(201);
    cookieA = (regA.headers.get('set-cookie') || '').split(';')[0] || '';

    const projRes = await req('POST', '/api/projects', {
      cookie: cookieA,
      body: {
        id: userAProjectId,
        code: 'SECA',
        name: 'Alice Private Project',
        description: 'Owned strictly by Alice',
        industry: 'Tech',
        templateId: 'tpl-blank',
        status: 'active',
        health: 'on_track',
        startDate: '2026-11-01',
        endDate: '2026-12-15',
        managerId: 'u-huong',
        memberIds: ['u-huong'],
        color: '#0f766e',
        phases: [
          {
            id: 'ph-sec-a',
            projectId: userAProjectId,
            name: 'Phase A',
            order: 1,
            color: '#0f766e',
          },
        ],
        createdAt: '2026-11-01',
      },
    });
    expect(projRes.status).toBe(201);

    const taskRes = await req('POST', '/api/tasks', {
      cookie: cookieA,
      body: {
        id: userATaskId,
        code: 'SECA-1',
        projectId: userAProjectId,
        phaseId: 'ph-sec-a',
        title: 'Alice Confidential Task',
        startDate: '2026-11-02',
        dueDate: '2026-11-10',
        estimatedHours: 8,
      },
    });
    expect(taskRes.status).toBe(201);

    // Register User B (separate account)
    const regB = await req('POST', '/api/auth/register', {
      body: {
        name: 'Bob Intruder',
        email: 'bob@nexoflow.test',
        password: 'BobPassword123!',
      },
    });
    expect(regB.status).toBe(201);
    cookieB = (regB.headers.get('set-cookie') || '').split(';')[0] || '';
  });

  afterAll(async () => {
    try {
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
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
          } catch {
            // Best-effort cleanup on Windows
          }
        }
      }
    }
  });

  it('SEC-01: Password hashing stores bcrypt digest, never plaintext, and verifies correctly', async () => {
    const { hashPassword, verifyPassword } = await import('../lib/auth.js');
    const plain = 'S3curePass!2026';
    const digest = await hashPassword(plain);

    expect(digest).not.toBe(plain);
    expect(digest.startsWith('$2')).toBe(true);
    expect(await verifyPassword(plain, digest)).toBe(true);
    expect(await verifyPassword('WrongPass!2026', digest)).toBe(false);
  });

  it('SEC-02: Login sets HttpOnly cookie on valid credentials and rejects invalid credentials with 401', async () => {
    const valid = await req('POST', '/api/auth/login', {
      body: { email: 'alice@nexoflow.test', password: 'AlicePassword123!' },
    });
    expect(valid.status).toBe(200);
    expect(valid.body.user.email).toBe('alice@nexoflow.test');
    const setCookie = valid.headers.get('set-cookie') || '';
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');

    const invalid = await req('POST', '/api/auth/login', {
      body: { email: 'alice@nexoflow.test', password: 'WrongPassword!' },
    });
    expect(invalid.status).toBe(401);
    expect(invalid.body.error).toBe('Invalid email or password');
  });

  it('SEC-03: Unauthenticated requests to protected API routes return 401', async () => {
    const me = await req('GET', '/api/auth/me');
    const projects = await req('GET', '/api/projects');
    const tasks = await req('GET', '/api/tasks');

    expect(me.status).toBe(401);
    expect(projects.status).toBe(401);
    expect(tasks.status).toBe(401);
  });

  it('SEC-04: Cross-user project read, update, and delete are denied with 403 and hidden from listings', async () => {
    const listB = await req('GET', '/api/projects', { cookie: cookieB });
    expect(listB.status).toBe(200);
    expect(listB.body).toEqual([]);

    const getA = await req('GET', `/api/projects/${userAProjectId}`, { cookie: cookieB });
    const putA = await req('PUT', `/api/projects/${userAProjectId}`, {
      cookie: cookieB,
      body: { name: 'Hijacked Name' },
    });
    const delA = await req('DELETE', `/api/projects/${userAProjectId}`, { cookie: cookieB });

    expect(getA.status).toBe(403);
    expect(putA.status).toBe(403);
    expect(delA.status).toBe(403);
  });

  it('SEC-05: Cross-user task read, update, comment, delete, and batch updates are denied with 403', async () => {
    const getT = await req('GET', `/api/tasks/${userATaskId}`, { cookie: cookieB });
    const putT = await req('PUT', `/api/tasks/${userATaskId}`, {
      cookie: cookieB,
      body: { title: 'Tampered' },
    });
    const commentT = await req('POST', `/api/tasks/${userATaskId}/comments`, {
      cookie: cookieB,
      body: { userId: 'u-huong', text: 'Unauthorized comment' },
    });
    const delT = await req('DELETE', `/api/tasks/${userATaskId}`, { cookie: cookieB });
    const batchT = await req('PUT', '/api/tasks/batch', {
      cookie: cookieB,
      body: {
        tasks: [{ id: userATaskId, updates: { title: 'Batch Tampered' } }],
        projects: [],
      },
    });

    expect(getT.status).toBe(403);
    expect(putT.status).toBe(403);
    expect(commentT.status).toBe(403);
    expect(delT.status).toBe(403);
    expect(batchT.status).toBe(403);
  });

  it('SEC-06: Demo reset endpoint denies unauthenticated requests (401) and disabled environments (403)', async () => {
    const unauth = await req('POST', '/api/projects/reset-demo');
    expect(unauth.status).toBe(401);

    const disabled = await req('POST', '/api/projects/reset-demo', { cookie: cookieA });
    expect(disabled.status).toBe(403);
  });
});
