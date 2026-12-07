# Lab 08 Verification Report – Code Review & Debugging

**Project:** NexoFlow (`lab03-nexoflow`) | **Intended Branch:** `feat/lab08-review-debug` (no Git write ops performed)

## 1. Test Isolation & Cleanup Fixes (`server/src/__tests__/tasks.api.test.ts`)
1. **Test-order coupling (`IT-01` → `IT-02`, `IT-03`, `IT-06`):** `IT-02`, `IT-03`, and `IT-06` now seed dedicated prerequisite tasks (`t-dup-seed`, `t-upd-1`, `t-rbk-existing`) while preserving all original assertions.
2. **Teardown & env restoration (`:22`, `:98-137`):** Nested `try/finally` guarantees `server.close()`, `disconnectPrisma()`, temp DB deletion (logging warnings via `console.warn` instead of silent `catch {}`), and `process.env.DATABASE_URL` restoration.

## 2. Demo Date Consistency & Timezone Hardening
- **Canonical Demo Fixes (`src/data/demoData.ts`, `server/src/data/demoProjects.ts`, `server/src/data/demoTasks.ts`):**
  - *Exact durations preserved:* `t-mkt-3a` (`2d`: `10-31..11-02`), `t-hr-6` (`4d`: `10-29..11-02`), `t-evt-6` (`4d`: `10-31..11-04`).
  - *Intentional container span expansions:* parent `t-web-4` (`+2d` → `10-28..11-08` to enclose `t-web-4b`), parent `t-mkt-3` (`+2d` → `10-31..11-08` to enclose `t-mkt-3a`), and `proj-event` (`+4d` → `10-26..12-14` to enclose `t-evt-9`). Intentional Action Center FS conflicts (`t-mkt-8`, `t-lch-5`) preserved.
- **UTC Server vs. `Asia/Ho_Chi_Minh` Calendar Dates:** `getTodayCalendarDate()` (`server/src/lib/taskValidation.ts`) uses `Intl.DateTimeFormat('en-CA', { timeZone: process.env.APP_TIMEZONE || 'Asia/Ho_Chi_Minh' })` instead of UTC `.toISOString().slice(0, 10)` (verified `2026-12-07T20:30:00Z` → `2026-12-08` ICT vs. `2026-12-07` UTC). Frontend `DEMO_TODAY = '2026-11-07'` is explicitly separated from `getRuntimeCalendarDate()` in `src/utils/calculations.ts`.
- **Manual Dev Demo Refresh (without overwriting user data):** Set `ALLOW_DEMO_RESET="true"` in `server/.env`, sign in as `demo@nexoflow.local`, and click **"Khôi phục Dữ liệu Mẫu"** in the sidebar footer (calls `POST /api/projects/reset-demo`).

## 3. Pre-Deployment Security Cleanup (All Subagent Findings Resolved)
- **Account-switch race (`src/store/useAppStore.ts`, `src/App.tsx`):** Added `authSessionEpoch` + `resetWorkspaceForAccountSwitch()` to invalidate in-flight loads/writes and clear Zustand + `localStorage` on logout/login.
- **Bounded rate limiting (`server/src/middleware/security.ts`, `server/src/routes/auth.ts`):** Added expired-key pruning + `2000`-key cap, per-IP (`30/15m`) + per-IP-email (`10/15m`) login limits, and `registerRateLimiter` (`10/15m`) on `/api/auth/register`.
- **Safe cookie decoding (`server/src/lib/auth.ts`):** Guarded `decodeURIComponent` with `try/catch` (malformed cookies return `401`, never `500`).
- **Server-derived comment authors (`server/src/routes/tasks.ts`):** `sanitizeCommentAuthors` enforces `req.authUser.id` for new comments across `POST /tasks`, `PUT /tasks/:id`, and `PUT /tasks/batch`.

## 4. Verification Results & Limitations
- **Standalone Test Runs:** `IT-02`, `IT-03`, `IT-06` passed independently (`exit 0,0,0`), `0` leftover temp DBs; temporary scratch audit script removed.
- **`/verify` (`lab03-nexoflow`):** `npm test` **40 / 40 passed** (`11.08s`), `npm run typecheck` **0 errors**, `npm run build` **passed** (`18.33s`). `dev.db` untouched (`110592` bytes).
- **Remaining Limitations:** In-memory rate-limit maps reset on server restart; Git branch/commit and Lab 09 PostgreSQL deployment remain manual next steps.
