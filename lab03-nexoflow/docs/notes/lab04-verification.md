# Lab 04 Verification Summary – Automated Testing & CI (NexoFlow)

**Scope:** Provisional Lab 04 scope (official Lab 04 course instructions were unavailable in `D:\AI_course`), continuing inside `lab03-nexoflow` on branch `feat/lab04-testing-ci`.

## 1. Automated Test Suite (34 Passing Tests)
- **Existing Regression Suite (`src/store/__tests__/p0-regressions.test.ts`):** 24/24 passed (unchanged).
- **New Unit Tests (`src/store/__tests__/task-domain.test.ts`):** 3/3 passed:
  - `UT-01`: Status-driven progress transitions (`100%` on complete, `50%` on reopen, explicit progress preserved).
  - `UT-02`: `createTaskSchema` rejection of empty title, invalid calendar date, `dueDate < startDate`, and negative `estimatedHours`.
  - `UT-03`: `hasParentCycle` rejection of self-parenting and multi-level ancestor cycles.
- **New Backend Integration Tests (`server/src/__tests__/tasks.api.test.ts`):** 7/7 passed against an ephemeral `127.0.0.1:0` Express server:
  - `IT-01`: `POST /api/tasks` creation (`201`) and persistence (`GET` `200`).
  - `IT-02`: Invalid payload (`400`) and duplicate `(projectId, code)` (`409`) rejection.
  - `IT-03`: `PUT /api/tasks/:id` update persistence (`200`) and nonexistent ID (`404`).
  - `IT-04`: `DELETE /api/tasks/:id` recursive multi-level descendant deletion (`parent -> child -> grandchild`).
  - `IT-05`: `DELETE /api/tasks/:id` cleanup of `predecessorIds` on surviving tasks.
  - `IT-06`: **True mid-transaction SQLite rollback** — `POST /api/projects` writes `Project` and `Task #1` inside `prisma.$transaction`, then `Task #2` triggers SQLite `P2002` (`409`); verified neither `Project` nor `Task #1` persisted (`404`).
  - `IT-07`: `PUT /api/tasks/:id` circular Finish-to-Start dependency rejection (`400`).

## 2. Repeatability & Database Isolation
- Ran `npm test` twice back-to-back:
  - Run 1: `3 passed (3) files, 34 passed (34) tests` (12.42s).
  - Run 2: `3 passed (3) files, 34 passed (34) tests` (5.25s).
- `server/prisma/dev.db` remained identical before and after both runs (`69632` bytes, `LastWriteTimeUtc: 2026-12-02T16:03:32.7607277Z`).
- Temporary SQLite test DBs created in `os.tmpdir()` via absolute `file:` URL before Prisma import, migrated with `prisma migrate deploy`, and removed in `afterAll`.

## 3. Typecheck, Build & CI
- `npm run typecheck`: Passed (0 errors across `server` and frontend).
- `npm run build`: Passed (`tsc` + `vite build` in 9.69s).
- CI workflow created at `.github/workflows/nexoflow-ci.yml` (`ubuntu-latest`, Node 22, `working-directory: lab03-nexoflow`, `npm ci`, `db:generate`, `npm test`, `typecheck`, `build`).
- **Pending:** Remote GitHub Actions execution will be verified once pushed to GitHub.
