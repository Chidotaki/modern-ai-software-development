# Lab 04 Verification Report – Automated Testing & Continuous Integration

**Project:** NexoFlow (`lab03-nexoflow`) | **Scope:** Provisional Lab 04 (official instructions unavailable locally)  
**Commits:** `6c78714` (`feat/lab04-testing-ci`), `72eaffd` (`main`, `origin/main`)

## 1. Lab Objectives
Introduce a focused, repeatable automated unit and backend integration test suite using existing Vitest infrastructure, isolate test SQLite databases from `dev.db`, and configure a GitHub Actions CI pipeline without modifying product behavior or duplicating the codebase.

## 2. Test Baseline & Added Coverage
- **Existing Baseline:** `24 / 24` passing Vitest regression tests (`src/store/__tests__/p0-regressions.test.ts`, unchanged).
- **Added Unit Tests (3 — `src/store/__tests__/task-domain.test.ts`):**
  - `UT-01`: Status-driven progress transitions (`100%` on complete, `50%` on reopen, explicit progress preserved).
  - `UT-02`: `createTaskSchema` rejection of empty title, invalid calendar date, `dueDate < startDate`, and negative `estimatedHours`.
  - `UT-03`: `hasParentCycle` rejection of self-parenting and multi-level ancestor cycles.
- **Added Backend Integration Tests (7 — `server/src/__tests__/tasks.api.test.ts`, ephemeral `127.0.0.1:0` server):**
  - `IT-01`: `POST /api/tasks` creation (`201`) and SQLite persistence (`GET` `200`).
  - `IT-02`: Invalid payload (`400`) and duplicate project task code (`409`) rejection.
  - `IT-03`: `PUT /api/tasks/:id` update persistence (`200`) and nonexistent ID (`404`).
  - `IT-04`: `DELETE /api/tasks/:id` recursive multi-level descendant deletion (`parent → child → grandchild`).
  - `IT-05`: `DELETE /api/tasks/:id` cleanup of removed IDs from `predecessorIds` on surviving tasks.
  - `IT-06`: **Real mid-transaction SQLite rollback** (details below).
  - `IT-07`: `PUT /api/tasks/:id` circular Finish-to-Start dependency rejection (`400`).

## 3. Final Local Verification Results
- **Automated Tests (`npm test`):** **34 / 34 passed** across 3 files, verified twice consecutively (Run 1: `12.42s`, Run 2: `5.25s`).
- **Real Transaction Rollback (`IT-06`):** `POST /api/projects` wrote a new `Project` and `Task #1` inside `prisma.$transaction`, then `Task #2` collided with existing PK `t-int-1` (`P2002` → `409`). Subsequent `GET` requests returned `404` for both the new `Project` and `Task #1`, proving genuine mid-transaction SQLite rollback rather than pre-write validation.
- **Test Database Isolation:** `tasks.api.test.ts` sets `process.env.DATABASE_URL` to a unique absolute `file:` path in `os.tmpdir()` before importing Prisma, applies migrations via `prisma migrate deploy`, disconnects Prisma, and removes the temp DB in `afterAll`. `server/prisma/dev.db` remained unchanged across both runs (`69632` bytes, `LastWriteTimeUtc: 2026-12-02T16:03:32.7607277Z`).
- **Typecheck (`npm run typecheck`):** Passed (`0` errors across `server` and frontend).
- **Production Build (`npm run build`):** Passed (`server` `tsc` + frontend `vite build` in `9.69s`).

## 4. GitHub Actions CI & Pull Request Status
- **Workflow:** `.github/workflows/nexoflow-ci.yml` (`ubuntu-latest`, Node `22`, `working-directory: lab03-nexoflow`, lockfile cache `lab03-nexoflow/package-lock.json`, running `npm ci`, `npm run db:generate`, `npm test`, `npm run typecheck`, `npm run build`).
- **Remote CI / PR Verification:** **Unverified locally / pending manual check on GitHub.** `gh` CLI is not authenticated in this environment (`gh auth login` / `GH_TOKEN` not configured), so remote Actions run results and PR reference could not be queried automatically.

## 5. Key Lessons Learned (AI-Assisted Testing)
- Setting `DATABASE_URL` dynamically *before* importing Prisma-dependent modules is essential to guarantee test isolation from `dev.db`.
- Testing pre-write Zod rejection (`400`) does not prove database atomicity; triggering a mid-transaction constraint error (`P2002`) proves real SQLite rollback.
- Invoking Prisma's JS entry point via `process.execPath` avoids Windows `.cmd` vs. Ubuntu shell portability issues in CI.

## 6. Remaining Limitations
- Remote GitHub Actions CI run status and PR link require manual verification on GitHub (or authenticating `gh`).
- Official Lab 04 course instructions were unavailable locally (provisional scope used).
- Authentication (`US-06`), ESLint (`npm run lint`), and browser E2E automation remain out of scope for Lab 04.
