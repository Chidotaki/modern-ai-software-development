# US-02 Engineering Verification Notes – NexoFlow (Lab 03)

**Scope:** Persistent Task & Subtask Management (`US-02`) in `lab03-nexoflow` (`http://localhost:5176` frontend, `http://localhost:3002` backend).  
**Status:** US-02 implemented and verified end-to-end. US-03 through US-06 not started.

---

## 1. Baseline Regression Results
- **Baseline (after copying `lab02-nexoflow` → `lab03-nexoflow`):** `npm test` (`vitest run`) → **1 passed (1) file, 24 passed (24) tests** (`src/store/__tests__/p0-regressions.test.ts`, 115 ms).
- **Post-Step 5:** Verified again after all Step 1–5 changes (zero tests removed, skipped, or weakened).

---

## 2. Summary of Steps 1–5
- **Step 1 (Schema, Migration & Explicit Seed):** Added `AppMeta` and `Task` models to `server/prisma/schema.prisma` with `@@unique([projectId, code])`, `projectId` FK (`onDelete: Cascade`), and self-referencing `parentId` (`onDelete: Cascade`). Applied migration `20261202084156_add_task_and_app_meta` and created explicit, tracked `npm run db:seed` (`AppMeta` key `demo_seed_v1`).
- **Step 2 (Backend Task & Subtask REST API + Atomic Transactions):** Implemented `server/src/lib/taskValidation.ts`, `server/src/lib/projectSerializer.ts`, and `server/src/routes/tasks.ts` (`GET /api/tasks`, `GET /api/tasks?projectId=...`, `GET /api/projects/:projectId/tasks`, `GET /api/tasks/:id`, `POST /api/tasks`, `PUT /api/tasks/batch`, `PUT /api/tasks/:id`, `POST /api/tasks/:id/comments`, `DELETE /api/tasks/:id`). Extended `server/src/routes/projects.ts` for atomic template `Project + Task[]` creation, phase-removal orphan protection, cascade delete, and transactional `POST /api/projects/reset-demo`.
- **Step 3 (API Client & Zustand Store Integration):** Created `src/api/tasks.ts` and `src/api/migration.ts`, updated `src/api/projects.ts`, integrated API-first `*Api` actions into `src/store/useAppStore.ts`, and removed `tasks` from Zustand `localStorage` `partialize`.
- **Step 4 (UI Component Integration):** Wired `AppLayout.tsx`, `QuickAddTaskBar.tsx`, `TaskDetailDrawer.tsx`, `ScheduleConflictModal.tsx`, `ProjectCalendarView.tsx`, `ProjectListView.tsx`, `ProjectBoardView.tsx`, `SmartTimelineView.tsx`, `DashboardPage.tsx`, `ActionCenterPanel.tsx`, `MyTasksPage.tsx`, and `WorkloadPage.tsx` to backend `*Api` actions. Zero synchronous UI mutation call sites remain outside `useAppStore.ts` and `__tests__`.
- **Step 5 (Concurrency/Migration Review, Live Verification & Docs):** Fixed multi-level subtask UI visibility in `TaskDetailDrawer.tsx`, unified all write mutations onto a global FIFO `globalWriteQueue` with in-flight hydration invalidation, verified remaining browser workflows (multi-level subtasks, schedule conflict preview, Action Center, Undo/Redo, backend outage & Retry recovery), and updated `AGENTS.md`, `README.md`, and `docs/PRD.md`.

---

## 3. Confirmed Issues Discovered & Corrections
1. **Outdated 55-task assumption corrected to 61 tasks:** Direct inspection of `src/data/demoData.ts` (`INITIAL_TASKS`) revealed **61** canonical demo tasks (not 55 as stated in older README text). Updated `server/src/data/demoTasks.ts`, `seed.ts`, `reset-demo`, `AGENTS.md`, `README.md`, and `docs/PRD.md`.
2. **Removed arbitrary `estimatedHours <= 10000` cap:** Original NexoFlow (`TaskDetailDrawer.tsx:345`) only enforces `>= 0`. Removed `.max(10000)` from `server/src/lib/taskValidation.ts`.
3. **Multi-level subtask creation blocked in `TaskDetailDrawer.tsx:710`:** Original code checked `{!task.parentId && !task.isMilestone && (...)}`, hiding the Subtasks section when viewing a child subtask. Updated to `{!task.isMilestone && (...)}` so `parent -> child -> grandchild` creation works in the UI.
4. **Cross-mutation concurrency & hydration race hardening (`src/store/useAppStore.ts`):** Unified per-entity queues and batch/Action Center/Undo/Redo/Reset Demo mutations onto a single FIFO `globalWriteQueue` and added `invalidateInFlightProjectLoad()` / `invalidateInFlightTaskLoad()` on every confirmed write so an older hydration response or concurrent single-entity/batch request cannot overwrite newer confirmed state.

---

## 4. Data Consistency & Migration Safeguards
- **Authoritative SQLite:** `projects` and `tasks` are excluded from Zustand `localStorage` `partialize`.
- **Explicit, tracked seed:** `npm run db:seed` checks `AppMeta` (`demo_seed_v1`) and skips if already applied, preventing deleted demo records from reappearing on restart or re-seed.
- **Atomic transactions (`prisma.$transaction`):** Template project+tasks creation, recursive task deletion + `predecessorIds` cleanup, combined Project+Task `PUT /api/tasks/batch`, and `POST /api/projects/reset-demo` commit or roll back atomically.
- **Migration (`src/api/migration.ts`):**
  - Supports user-created records, modified demo records (update-if-exists / create-if-new), multi-level subtasks (parent-first topological sort), comments, and dependencies (Pass 2 after all tasks exist).
  - Only calls `markLegacyMigrationCompleted()` when `failures.length === 0`.
  - **Known limitations:** Lab 02 (`5175`) and Lab 03 (`5176`) have distinct browser origins, so cross-port transfer requires explicit JSON export/import (`buildExportSnapshot` + `importWorkspaceSnapshotToBackend`); intentionally deleted demo tasks from a legacy `localStorage` snapshot are not automatically deleted from SQLite during additive import (requires explicit deletion or Reset Demo).

---

## 5. Actual Verification Results
- **Isolated Backend Smoke Suite (Step 2, `smoke-verify.db` on `localhost:3002`):** **18/18 checks passed** (CRUD, multi-level subtasks, duplicate code `409`, invalid project `404`, cross-project phase/parent/predecessor `400`, circular parent/dependency `400`, invalid date range `400`, comments, recursive delete + `predecessorIds` cleanup, combined batch update + atomic rollback, atomic project+tasks creation, phase-removal orphan guard, persistence after server restart, cascade delete, transactional reset-demo).
- **Store + API Integration Checks (Step 3, `smoke-step3.db`):** **6/6 checks passed** (hydration, CRUD, failed-create non-mutation, atomic template project+tasks, batch schedule + Undo/Redo, reset-demo).
- **Live Browser Verification (`http://localhost:5176` + `http://localhost:3002`, Steps 4 & 5):**
  - Hydration of 5 projects and seeded tasks (`GET /api/projects` `200`, `GET /api/tasks` `200`).
  - Task create, title edit, rapid status updates (`Đang thực hiện` → `Chờ duyệt`), subtask, comment, and recursive delete — all verified across full page reloads.
  - **Multi-Level Subtasks:** Created `ML Parent` → `ML Child` → `ML Grandchild`, verified hierarchy persisted across reload, deleted `ML Parent` (`DELETE /api/tasks/:id` `200`), confirmed all 3 removed before and after reload.
  - **Schedule Conflict Preview:** Triggered `ScheduleConflictModal` (`MKT-205` depending on `MKT-211`); Cancel left dates/deps unchanged; Confirm executed `PUT /api/tasks/batch` (`200`) and persisted across reload.
  - **Action Center + Smart Impact Preview + Undo/Redo:** Applied Reschedule on `[WEB-103]` (`PUT /api/tasks/batch` `200`, shifting 5 tasks and `WEB-01` `endDate` `04/12/2026` → `06/12/2026`), Undo (`200`), Redo (`200`), confirmed persistence across reload, and restored demo state via `"Khôi phục Dữ liệu Mẫu"` (`POST /api/projects/reset-demo` `200`).
  - **Backend Failure & Recovery:** Stopped Lab 03 backend (`3002`); reload displayed `Lỗi API Máy chủ: API request failed (500)` banner + `"Thử lại"` button; Quick Add failed with inline `API request failed (500)` and did not add task or show false success toast; restarted backend (`3002`), clicked `"Thử lại"`, and confirmed `GET /api/projects` (`200`) + `GET /api/tasks` (`200`) cleared the banner and recovered all 5 projects and tasks.
  - **Views & Navigation:** Verified List, Board, Calendar, Smart Timeline, Dashboard, Workload, Reports, and Roadmap.

---

## 6. US-02 Acceptance Criteria Checklist

| AC ID | Implementation Evidence | Relevant Source Files | Verification Method | Actual Result | Status |
|---|---|---|---|---|---|
| **AC-2.1** (Task & Multi-Level Subtask Creation + Persistence) | Zod-validated `POST /api/tasks` + `@@unique([projectId, code])` + `quickAddTaskApi` wired in QuickAdd, Calendar, and TaskDetailDrawer | `server/prisma/schema.prisma`, `server/src/routes/tasks.ts`, `src/api/tasks.ts`, `src/store/useAppStore.ts`, `src/features/projects/QuickAddTaskBar.tsx`, `src/components/forms/TaskDetailDrawer.tsx` | Isolated API smoke suite + Live browser (`5176`/`3002`) with full reload | Created parent, child, and grandchild tasks (`201`), unique codes enforced (`409` on duplicate), all persisted across page reload and server restart | **PASS** |
| **AC-2.2** (Recursive Descendant Deletion & Dependency Cleanup) | Transactional `DELETE /api/tasks/:id` using `getTaskAndAllDescendantIds` + `predecessorIds` stripping + confirmed delete in `TaskDetailDrawer` | `server/src/lib/taskValidation.ts`, `server/src/routes/tasks.ts`, `src/store/useAppStore.ts`, `src/components/forms/TaskDetailDrawer.tsx` | Isolated API smoke suite + Live browser (`5176`/`3002`) with full reload + Vitest `P0-03` | Deleting parent (`200`) removed child & grandchild in SQLite and UI, stripped removed IDs from surviving dependents, stayed deleted after reload | **PASS** |

---

## 7. Remaining Limitations
- Authentication and authorization (`US-06`) remain deferred; not production-ready.
- `User`, `undoStack`/`redoStack`, and UI preferences remain in `localStorage` until future labs.
- Cross-origin `localStorage` transfer between Lab 02 (`5175`) and Lab 03 (`5176`) is not automatic and requires explicit JSON export/import via `src/api/migration.ts` (no dedicated UI button added in Lab 03 to avoid unrequested UI redesign).
- Live browser test of Action Center **Reassign** tab (separately from Reschedule) was not clicked in the browser during Step 5, though both Reschedule and Reassign share `PUT /api/tasks/batch` and `applyActionReassignResolution` is covered by the 24-test Vitest suite.
