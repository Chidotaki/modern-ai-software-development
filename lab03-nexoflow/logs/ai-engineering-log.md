# AI Engineering Log – Lab 03 (NexoFlow)

**Project:** NexoFlow – Project and Resource Management Platform (`lab03-nexoflow`)  
**Course:** Modern AI Software Developer (Individual Learning Project)  
**AI Coding Agent:** Google Antigravity  
**Ports:** Frontend `http://localhost:5176` (`strictPort: true`), Backend `http://localhost:3002`

> **Verification Attribution Note:** All automated checks (`npm test`, `npm run typecheck`, `npm run build`), isolated API smoke tests, and live headless browser checks documented below were executed as **AI-assisted verification** via terminal commands and the Antigravity browser agent. Manual human review covered plan approvals, step-by-step gatekeeping, and Git branch/commit/merge operations. Any additional manual browser testing by the developer is marked as not recorded / pending.

---

## Entry 1: US-02 – Persistent Task & Subtask Management

- **Date:** 2026-12-02
- **User Story:** **US-02 – Task & Subtask Management** (*Create, view, update, and delete tasks and multi-level subtasks within a project, persisted in SQLite via Prisma while preserving all existing NexoFlow UI/UX and business logic.*)
- **Goal:** Migrate NexoFlow's `Task` and multi-level `Subtask` entities from browser `localStorage` to a Zod-validated Express + Prisma + SQLite backend without breaking existing views, Finish-to-Start (FS) dependencies, Action Center, Undo/Redo, or the 24-test Vitest regression suite.

### Key Prompts Used
1. **Plan & Baseline Prompt:** Copy `lab02-nexoflow` → `lab03-nexoflow` (excluding `node_modules`, `dist`, `.env`, `*.db`), configure ports `5176`/`3002`, establish the 24-test Vitest baseline, inspect all Task/Subtask mutation paths, and present a step-by-step US-02 plan before writing feature code.
2. **Step 1 Approval (with corrections):** Enforce `@@unique([projectId, code])`, FK cascades, `AppMeta`-tracked explicit demo seed (no auto-reseed on startup), and resume cleanly using a script file instead of multiline `npx tsx -e`.
3. **Step 2 Approval:** Implement Task & Subtask REST endpoints (`/api/tasks`, `/api/tasks/batch`, `/api/tasks/:id/comments`, `/api/projects/:projectId/tasks`), domain validation, and atomic Prisma transactions (`POST /api/projects` with template tasks, recursive delete + dependency cleanup, combined Project+Task `PUT /api/tasks/batch`, transactional `reset-demo`).
4. **Step 3 Approval:** Build `src/api/tasks.ts`, `src/api/migration.ts`, update `src/api/projects.ts` and `useAppStore.ts`, remove `tasks` from `localStorage` `partialize`, and audit backend validation compatibility (catching arbitrary `estimatedHours <= 10000`).
5. **Step 4 Approval:** Wire every production UI component (`AppLayout`, `QuickAddTaskBar`, `TaskDetailDrawer`, `ScheduleConflictModal`, `ProjectListView`, `ProjectBoardView`, `ProjectCalendarView`, `SmartTimelineView`, `DashboardPage`, `ActionCenterPanel`, `MyTasksPage`, `WorkloadPage`) to backend `*Api` actions with serialized mutation safety.
6. **Step 5 Approval:** Complete outstanding live browser checks (multi-level subtasks, schedule conflict preview, Action Center, Undo/Redo, backend outage & Retry recovery), review concurrency/migration, update `AGENTS.md`/`README.md`/`docs/PRD.md`, and write `docs/notes/us-02-verification.md`.

### What the Agent Planned
- A 5-step incremental Plan → Build → Verify sequence:
  1. Prisma `Task` + `AppMeta` schema, migration, and tracked explicit seed.
  2. Express + Zod REST API and atomic Prisma transactions.
  3. Frontend API clients (`src/api/tasks.ts`, `src/api/projects.ts`), migration helper (`src/api/migration.ts`), and Zustand API-first integration.
  4. UI component integration across all mutation call sites.
  5. Concurrency/migration review, live end-to-end browser verification, and documentation updates.

### What the Agent Implemented
- **Database & Seed:** `server/prisma/schema.prisma` (`AppMeta`, `Project`, `Task` with `@@unique([projectId, code])` and `onDelete: Cascade`), migration `20261202084156_add_task_and_app_meta`, `server/src/data/demoTasks.ts` (61 canonical tasks), and tracked explicit `server/prisma/seed.ts`.
- **Backend API:** `server/src/lib/taskValidation.ts`, `server/src/lib/projectSerializer.ts`, `server/src/routes/tasks.ts`, updated `server/src/routes/projects.ts`, `server/src/middleware/errorHandler.ts`, and `server/src/app.ts`.
- **Frontend Integration:** `src/api/tasks.ts`, `src/api/projects.ts`, `src/api/migration.ts`, `src/store/useAppStore.ts` (API-first `*Api` actions, global FIFO `globalWriteQueue`, monotonic sequence tokens, and in-flight hydration invalidation), plus all 12 UI components wired to backend actions.
- **Documentation:** Updated `AGENTS.md`, `README.md`, `docs/PRD.md`, and created `docs/notes/us-02-verification.md`.

### What Was Verified (AI-Assisted Verification)
- **Automated Checks:** `npm test` (`24/24` Vitest tests passed), `npm run typecheck` (0 errors), `npm run build` (both `server` and frontend passed).
- **Isolated API Smoke Suite (`smoke-verify.db` on `localhost:3002`):** `18/18` checks passed (CRUD, multi-level subtasks, `409` duplicate code, `404` invalid project, `400` cross-project phase/parent/predecessor, circular parent/dependency, invalid dates, comments, recursive delete + `predecessorIds` cleanup, atomic combined batch + rollback, atomic template project+tasks, phase-removal guard, server-restart persistence, cascade delete, transactional reset-demo).
- **Store Integration Checks (`smoke-step3.db`):** `6/6` checks passed.
- **Live Browser Checks (`http://localhost:5176` + `http://localhost:3002`):** Hydration of 5 projects & 61 tasks; task create/edit/rapid status/comment/subtask/delete + reload; multi-level subtasks (`ML Parent` → `ML Child` → `ML Grandchild`) + reload + recursive delete; Schedule Conflict Preview cancel & confirm (`PUT /api/tasks/batch` `200`) + reload; Action Center Reschedule (`WEB-103` + `WEB-01` `endDate`) + Undo/Redo + reload + Reset Demo; backend outage (`500` error banner + failed Quick Add with no false success) + restart & Retry recovery (`200`).

### What Was Wrong or Required Correction
1. **Outdated 55-task assumption:** Earlier README text stated 55 demo tasks; direct script inspection of `src/data/demoData.ts` revealed **61** canonical tasks. Corrected across `demoTasks.ts`, `seed.ts`, `reset-demo`, and docs.
2. **Multiline `npx tsx -e` hang:** Running a multiline inline TypeScript command in PowerShell hung for >30 minutes. Resolved by switching to a temporary script file invoked via local `node_modules\.bin\tsx.cmd`.
3. **Arbitrary `estimatedHours <= 10000` cap:** Added in Step 2 Zod validation without a basis in original NexoFlow (`TaskDetailDrawer.tsx:345` only enforces `>= 0`). Removed in Step 3.
4. **Multi-level subtasks blocked in UI:** `TaskDetailDrawer.tsx:710` originally checked `{!task.parentId && !task.isMilestone && (...)}`, hiding the Subtasks section on child tasks. Changed to `{!task.isMilestone && (...)}` in Step 5.
5. **Separate mutation queues & hydration races:** Step 4 used per-entity queues without covering batch/Action Center/Undo/Redo/Reset Demo or invalidating in-flight hydration loads. Unified onto a single FIFO `globalWriteQueue` with `invalidateInFlightProjectLoad()` / `invalidateInFlightTaskLoad()` in Step 5.
6. **TypeScript strictness fixes:** Fixed `ImportMeta.env` typing in `useAppStore.ts` and Express v5 `req.params` typing (`unknown`) in `server/src/routes/projects.ts`.

### Important Human Decisions & Approvals
- Enforced strict Plan → Approve → Step-by-Step Build → Verify gating (Steps 1 through 5 individually reviewed and approved).
- Required `AppMeta`-tracked explicit seeding so deleting all projects/tasks never causes demo data to reappear on restart.
- Required combined Project+Task transactional boundaries (`PUT /api/tasks/batch`) rather than task-only batching.
- Required explicit documentation of cross-origin `localStorage` limitations (`5175` vs. `5176`) and an explicit export/import strategy.
- Managed all Git commits, branches, and merges manually from the parent repository.

### What I Learned
- Always inspect authoritative source data directly instead of trusting documentation numbers (55 vs. 61 tasks).
- Avoid multiline inline shell evaluations in Windows PowerShell; prefer short script files with explicit timeouts.
- Client-side stale-response tokens alone do not prevent SQLite write races when single-entity and batch endpoints overlap; a lightweight global FIFO write queue + hydration invalidation solves both cleanly.

### Relevant Git Commits & Pull Requests
- Branch: `feat/lab03-us02-task-management` (merged into `main`)
  - `8051317` — `feat(lab03): implement task REST API and atomic project-task transactions`
  - `85ccb11` — `feat(lab03): integrate task API client and Zustand persistence`
  - `1f33138` — `feat(lab03): connect NexoFlow UI to persistent task and subtask APIs`
  - `7afff86` — `fix(lab03): harden task consistency and complete US-02 verification`
  - `803ef74` — `Feat/lab03 us02 task management` (merge to `main`)
- Pull request comments / reviews: *Not recorded (solo project).*

---

## Entry 2: US-03 – Multi-View Execution & Kanban Board

- **Date:** 2026-12-02
- **User Story:** **US-03 – Multi-View Execution & Kanban Board** (*Switch between List, Board, Calendar, and Smart Timeline views with consistent task data and filters, and move tasks across Kanban columns with immediate metric updates and backend persistence.*)
- **Goal:** Audit existing multi-view and Kanban board behavior against `AC-3.1` and `AC-3.2`, fix any confirmed consistency bugs without redesigning the UI, verify drag-and-drop, dropdown, filters, member guard, API failure handling, and complete the remaining Action Center Reassign browser check.

### Key Prompts Used
1. **US-03 Audit & Planning Prompt:** Inspect `ProjectListView.tsx`, `ProjectBoardView.tsx`, `ProjectCalendarView.tsx`, `SmartTimelineView.tsx`, `ProjectsPage.tsx`, `TaskDetailDrawer.tsx`, `useAppStore.ts`, and `src/api/tasks.ts`; determine what is already implemented vs. missing; propose a verification-focused plan without inventing unnecessary code changes.
2. **US-03 Execution Approval:** Fix the confirmed `ProjectBoardView.tsx` bugs, audit other status-change call sites, execute live browser verification for AC-3.1, AC-3.2 (both actual HTML5 drag-and-drop and dropdown), Action Center Reassign, and Kanban API failure handling, update docs, and add a concise rule to `AGENTS.md`.

### What the Agent Planned
- Recognized that US-03 was largely already functional on top of US-02, and proposed a minimal, verification-focused plan:
  1. Fix 2 confirmed consistency bugs in `ProjectBoardView.tsx` (and audit other status call sites).
  2. Run comprehensive live browser verification for AC-3.1, AC-3.2 (actual drag-and-drop + dropdown + rapid changes + Member guard + offline API failure), and Action Center Reassign.
  3. Update `docs/PRD.md`, `AGENTS.md`, and create `docs/notes/us-03-verification.md`.

### What the Agent Implemented
- `src/features/projects/ProjectBoardView.tsx`: Removed the drag-and-drop `progress` override so `updateTaskApi` enforces centralized `100%`/`50%` progress rules; gated the success toast behind `if (updated)`.
- `src/features/workload/WorkloadPage.tsx`: Gated the reassignment success toast behind `if (updated)`.
- `docs/PRD.md`, `AGENTS.md` (65 lines, adding the centralized-business-rules & confirmed-toast rule), and `docs/notes/us-03-verification.md`.

### What Was Verified (AI-Assisted Verification)
- **AC-3.1 (Cross-View Consistency):** Created `"Verify US03 Sync"` (`MKT-216`, `201`), verified it in List, Board (`Cần làm`), Calendar (`12/11/2026`), and Smart Timeline; verified search filter across all 4 views; verified project switching (`MKT-02` → `WEB-01` → `MKT-02`) and parent-child hierarchy; verified deletion across all 4 views + reload.
- **AC-3.2 (Kanban Drag-and-Drop & Dropdown):**
  - Actual HTML5 drag-and-drop: `To Do` → `In Progress` (`200`), `In Progress` → `Completed` (`200`, `100%`, header pill `4/13 (31%)` → `5/13 (38%)`), `Completed` → `In Progress` (`200`, progress reset to `50%`, header pill `4/13 (31%)`).
  - Card status dropdown: `In Progress` → `Completed` (`100%`) → `To Do` (`50%`); rapid consecutive `To Do` → `In Progress` → `Review` (`200`, `200`) persisted across reload and all 4 views.
  - Member perspective guard: Dragging `MKT-207` (assigned to `Lê Thanh Bình`) while acting as `Nguyễn Phương Lan` in `Thành viên` mode fired `0` `PUT`s, left the card in `Cần làm`, and showed no false success toast.
- **Kanban API Failure:** Stopped Lab 03 backend (`3002`), attempted status move on `MKT-207` → `PUT` returned `500`, error toast `"Cập nhật trạng thái thất bại · API request failed (500)"` appeared, no false success toast, card and metrics (`4/12 (33%)`) remained unchanged.
- **Action Center Reassign (US-02 Regression Check):** Smart Impact Preview **Phương án B** on `[WEB-103]` (`Hoàng Anh Tuấn` → `Phạm Thu Hương`, `PUT /api/tasks/batch` `200`), Undo (`200`), Redo (`200`), reload persistence, and final Undo (`200`) restoring clean state without Reset Demo.
- **Automated Checks:** `npm test` (`24/24` Vitest tests), `npm run typecheck` (0 errors), `npm run build` (passed in `10.06s`).

### What Was Wrong or Required Correction
1. **Git branch base mismatch:** Initially `feat/lab03-us03-kanban-integration` was branched from `main` prior to US-02's merge (`cb69f7c`), leaving `lab03-nexoflow/` without tracked US-02 files. Detected via read-only `git log`/`git branch -vv` and resolved by the developer merging `main` (`803ef74`).
2. **Kanban drag-and-drop progress override (`ProjectBoardView.tsx:58`):** Dragging a `completed` task back to an active column kept progress at `100%` instead of resetting to `50%`. Fixed by delegating to `updateTaskApi`.
3. **False success notifications (`ProjectBoardView.tsx:61`, `WorkloadPage.tsx:79`):** Toasts fired even when `updateTaskApi` returned `null`. Fixed by checking `if (updated)`.

### Important Human Decisions & Approvals
- Approved a verification-focused US-03 plan with minimal bug fixes rather than unnecessary rewrites.
- Required testing **actual HTML5 drag-and-drop** separately from the status dropdown, plus testing Member guard rejections and backend failure behavior.
- Directed adding the centralized-business-rules & confirmed-feedback rule to `AGENTS.md`.

### What I Learned
- Auditing existing features before coding prevents unnecessary rewrites while still uncovering subtle domain-consistency bugs.
- Duplicating transition rules inside UI event handlers (like drag-and-drop) causes silent drift between interaction paths (drag vs. dropdown vs. List View).
- Verifying negative/failure paths (Member guard, stopped backend) catches false-success UX bugs that happy-path testing completely misses.

### Relevant Git Commits & Pull Requests
- Branch: `feat/lab03-us03-kanban-integration` (merged into `main`)
  - `ad10ee0` — `fix(lab03): align Kanban status transitions and complete US-03 verification`
  - `63fc3c4` — `feat(lab03): complete US-03 multi-view execution and Kanban integration`
- Pull request comments / reviews: *Not recorded (solo project).*

---

## Actual Engineering Lessons Summary

1. **55 vs. 61 demo tasks:** Direct inspection of `src/data/demoData.ts` caught that `INITIAL_TASKS` actually contains 61 tasks, preventing seed/documentation drift.
2. **Arbitrary `estimatedHours <= 10000` cap:** Removed from `server/src/lib/taskValidation.ts` after checking original `TaskDetailDrawer.tsx:345` (`>= 0` only).
3. **Multiline inline terminal hangs:** Multiline `npx tsx -e` hung in PowerShell; switching to temporary script files executed with local `tsx.cmd` was fast and reliable.
4. **Multi-level subtasks UI condition:** `TaskDetailDrawer.tsx:710` blocked grandchild creation via `!task.parentId`; removing that guard aligned the UI with `P0-03` and the backend schema.
5. **Separate mutation queues:** Per-entity queues alone did not serialize overlapping single-entity and batch mutations.
6. **Global FIFO queue + hydration invalidation:** Unifying all writes onto `globalWriteQueue` and incrementing `latestProjectsLoadSeq`/`latestTasksLoadSeq` on confirmed writes eliminated cross-mutation and stale-hydration races.
7. **Cross-origin `localStorage` limitations:** Lab 02 (`5175`) and Lab 03 (`5176`) have separate origins; documented and addressed via explicit JSON export/import helpers in `src/api/migration.ts`.
8. **Kanban drag-and-drop progress drift:** Overriding `progress` in `ProjectBoardView.tsx` broke the `100% → 50%` reopen rule on drag-and-drop.
9. **False success toasts:** `ProjectBoardView.tsx` and `WorkloadPage.tsx` fired success toasts even when `updateTaskApi` returned `null`.
10. **Centralized business rules:** Keeping transition logic exclusively in the domain/store layer ensures uniform behavior across all views.
11. **Testing failure paths:** Stopping the Lab 03 backend (`3002`) during active sessions proved error banners, inline errors, retry recovery, and absence of false success toasts.

---

## Consolidated Verification Summary (US-02 & US-03)

| Area | Verification Type | Actual Result |
|---|---|---|
| **US-02 Acceptance Criteria (`AC-2.1`, `AC-2.2`)** | AI-assisted API smoke + live browser | **PASS** (full evidence in `docs/notes/us-02-verification.md`) |
| **US-03 Acceptance Criteria (`AC-3.1`, `AC-3.2`)** | AI-assisted live browser | **PASS** (full evidence in `docs/notes/us-03-verification.md`) |
| **Isolated API Smoke Checks** | AI-assisted Node script (`smoke-verify.db`) | **18/18 PASS** (including server restart & atomic rollback) |
| **Store + API Integration Checks** | AI-assisted `tsx` script (`smoke-step3.db`) | **6/6 PASS** |
| **Existing Regression Suite (`npm test`)** | Automated Vitest | **24/24 PASS** (`src/store/__tests__/p0-regressions.test.ts`, 124 ms) |
| **Typecheck (`npm run typecheck`)** | Automated TypeScript (`server` + frontend) | **PASS** (0 errors) |
| **Production Build (`npm run build`)** | Automated `tsc` + `vite build` | **PASS** (built in 10.06s) |
| **Manual Developer Browser Verification** | Human | *Not recorded / pending* |

### Remaining Limitations
- Authentication and server-side authorization (`US-06`) are deferred; Member perspective checks are frontend demo guards only.
- `User`, `undoStack`/`redoStack`, and UI preferences remain in `localStorage`.
- Cross-origin `localStorage` migration (`5175` → `5176`) requires explicit JSON export/import (`src/api/migration.ts`).
- Expanded automated backend/E2E test coverage is reserved for Lab 04.

---

## Agent Context Improvement (`AGENTS.md`)

During US-03, the following rule was added to `AGENTS.md` (currently 65 lines, well under the 150-line limit):

> *"Keep business rules centralized in the domain/store layer. UI components must not duplicate or override existing domain transition rules. Display success feedback only after confirmed successful operations."*

**Motivation from actual bugs:** In `ProjectBoardView.tsx`, duplicating progress logic inside `handleDropOnColumn` (`progress: targetStatus === 'completed' ? 100 : task.progress`) overrode `updateTaskApi`'s centralized reopen rule (`50%`), and both `ProjectBoardView.tsx` and `WorkloadPage.tsx` displayed success toasts without checking whether `updateTaskApi` returned an updated task (`null` when blocked by the Member guard). Capturing this rule in `AGENTS.md` prevents future UI components from reintroducing duplicated rules or false-positive notifications.

---

## Lab 03 Exit Ticket (Proposed Answer)

**Actual AI-generated / prototype code corrected (`src/features/projects/ProjectBoardView.tsx`, lines 56–65):**

```tsx
// Before (buggy):
await updateTaskApi(taskId, {
  status: targetStatus,
  progress: targetStatus === 'completed' ? 100 : task.progress,
});
addToast({ title: `Đã chuyển sang "${TASK_STATUS_CONFIG[targetStatus].label}"`, ... });

// After (corrected):
const updated = await updateTaskApi(taskId, {
  status: targetStatus,
});
if (updated) {
  addToast({ title: `Đã chuyển sang "${TASK_STATUS_CONFIG[targetStatus].label}"`, ... });
}
```

**Why it was changed:**  
1. Explicitly passing `progress: task.progress` when dragging a `completed` task (`100%`) back to `in_progress` or `todo` bypassed `updateTaskApi`'s centralized domain rule that resets reopened tasks to `50%`, causing drag-and-drop to behave differently from the status dropdown and List View.  
2. Calling `addToast` unconditionally produced a false success notification whenever `updateTaskApi` returned `null` (such as when the Member perspective guard rejected dragging another user's task). Checking `if (updated)` ensures success feedback is shown only after a confirmed backend update.
