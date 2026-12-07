# Lab 07 Verification Report – Security Essentials

**Project:** NexoFlow (`lab03-nexoflow`) | **Branch:** `feat/lab07-security`  
**Scope:** Provisional Lab 07 (official Lab 07 course instructions unavailable locally)

## 1. Secret Management Audit (Verified Clean)
- **Tracked Files & Git History:** Audited via read-only `git ls-files`, `git grep`, and `git log --all -G` — **0** committed `.env`, `*.db`, PATs, private keys, or `VITE_*` secrets found; no credential rotation required.
- **Ignore & Example Hygiene:** Updated `.gitignore` to ignore `.env.*` (except `!.env.example`) and SQLite `-wal`/`-shm` files; `.env.example` contains placeholders only (`PORT`, `DATABASE_URL`, `CORS_ORIGIN`, `COOKIE_SECURE`, `ALLOW_DEMO_RESET`, `DEMO_SEED_EMAIL`, `DEMO_SEED_PASSWORD`).
- **Production Frontend Bundle (`dist/assets/*.js`):** Audited for `DATABASE_URL`, `DEMO_SEED_PASSWORD`, `ALLOW_DEMO_RESET`, `passwordHash`, `nexoflow_session`, and token/key prefixes — **0** matches.

## 2. Authentication & Session Design
- **Database Schema:** Added `User`, `Session` (SHA-256 `tokenHash`, `expiresAt`), and `Project.ownerId` via Prisma migration `20261207194825_add_user_session_auth`.
- **Password Hashing:** `bcryptjs` (`10` salt rounds) in `server/src/lib/auth.ts`; plaintext passwords are never stored or logged.
- **Session Cookies:** Opaque 32-byte random tokens stored hashed in SQLite, delivered via `HttpOnly; Path=/; SameSite=Lax; Max-Age=604800` (+ `Secure` when `NODE_ENV=production` or `COOKIE_SECURE=true`). Zero tokens or passwords in `localStorage`.
- **Endpoints (`server/src/routes/auth.ts`):** `POST /api/auth/register`, `POST /api/auth/login` (rate-limited), `POST /api/auth/logout`, `GET /api/auth/me`.
- **Frontend UI:** Added minimal `AuthPage.tsx` (Login/Register) using NexoFlow's ledger palette, auth gate in `App.tsx`, `credentials: 'include'` on API clients, and removed the demo role/user bypass switcher from `AppLayout.tsx`.

## 3. Authorization & API Hardening
- **Server-Side Ownership (`requireAuth` + `assertProjectOwner`):** All `/api/projects` and `/api/tasks` routes require a valid session (`401` otherwise) and verify `project.ownerId === req.authUser.id` (`403` on cross-user project, task, subtask, comment, or `PUT /api/tasks/batch` access). `POST /api/projects` sets `ownerId` server-side; `POST /api/tasks/:id/comments` uses authenticated `userId`.
- **Guarded Dev Demo Mechanism:** `POST /api/projects/reset-demo` requires auth + `NODE_ENV !== 'production'` + `ALLOW_DEMO_RESET=true` (`403` otherwise) and scopes resets to the current user without touching other users' projects. `server/prisma/seed.ts` refuses production and assigns demo projects to the dev demo user.
- **Hardening (`server/src/middleware/security.ts`):** Explicit `CORS_ORIGIN` + credentialed CSRF origin rejection (`403`), security headers (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `x-powered-by` disabled), in-memory login rate limiter (`10` attempts / `15 min` → `429`), Zod validation, and sanitized errors (no stack traces).

## 4. Actual Verification Results
- **`npm test`:** **40 / 40 passed** across 4 files (`15.92s`; 24 regression + 3 unit + 7 API + 6 security tests: `SEC-01`–`SEC-06`).
- **`npm run typecheck`:** **Passed** (`0` errors across `server` and frontend).
- **`npm run build`:** **Passed** (`server` `tsc` + `vite build` in `21.48s`).
- **Final Security Sanity Check:** Verified unowned (`ownerId: null`) projects are denied (`403`) while `db:seed` assigns dev demo projects to the dev account; cross-project/user `predecessorIds` (`400`) and mixed-owner `PUT /api/tasks/batch` (`403`) are rejected before writes; `POST /api/auth/logout` deletes the server `Session` row; `NODE_ENV=production` blocks demo reset/seed even if `ALLOW_DEMO_RESET=true`. **Fixed confirmed client-state leak:** removed `undoStack`, `redoStack`, `selectedProjectId`, and `projectTaskSeq` from `localStorage` `partialize`, disabled automatic legacy `localStorage` import in `useAppStore.ts`, and added full Zustand + `localStorage` reset on logout/login in `App.tsx`.

## 5. Deployment Considerations & Remaining Limitations
- **Deployment:** Set `NODE_ENV=production`, `COOKIE_SECURE=true`, `ALLOW_DEMO_RESET=false`, and exact HTTPS `CORS_ORIGIN` in server env; serve behind HTTPS so `Secure` cookies work properly.
- **Limitations:** In-memory login rate limiter resets on server restart (use Redis/shared store in multi-instance production); SQLite remains temporary until Lab 09 PostgreSQL; OAuth, email verification, 2FA, password reset, and multi-member project sharing remain out of scope.
