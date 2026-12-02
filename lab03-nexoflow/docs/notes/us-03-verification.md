# US-03 Engineering Verification Notes – NexoFlow (Lab 03)

**Scope:** Multi-View Execution & Kanban Board (`US-03`) in `lab03-nexoflow` (`http://localhost:5176` frontend, `http://localhost:3002` backend).  
**Status:** US-03 implemented and verified end-to-end. US-04 through US-06 not started.

---

## 1. Initial Implementation Audit
- All 4 project views (`ProjectListView.tsx`, `ProjectBoardView.tsx`, `ProjectCalendarView.tsx`, `SmartTimelineView.tsx`) already read authoritative `projects` and `tasks` from `useAppStore` (backed by SQLite via `/api/projects` and `/api/tasks`) and share the same filter state in `ProjectsPage.tsx`.
- **Intentional view-specific presentation rules preserved:**
  - `ProjectListView` and `SmartTimelineView` receive `hierarchicalFilteredTasks` (keeping parent rows visible when a child matches a filter).
  - `ProjectBoardView` and `ProjectCalendarView` receive flat `filteredTasks`.
  - `ProjectBoardView` renders the 5 active NexoFlow Kanban columns (`todo`, `in_progress`, `review`, `blocked`, `completed`), excluding `cancelled` tasks from active columns and completion denominators.

---

## 2. Confirmed Bugs & Minimal Code Corrections
1. **Kanban drag-and-drop progress override (`src/features/projects/ProjectBoardView.tsx:56-59`):**
   - *Issue:* `handleDropOnColumn` passed `progress: targetStatus === 'completed' ? 100 : task.progress`, leaving a `completed` (`100%`) task stuck at `100%` when dragged back to `in_progress` or `todo`, overriding `updateTaskApi`'s centralized reopen rule (`50%`).
   - *Fix:* Removed the explicit `progress` override so `updateTaskApi(taskId, { status: targetStatus })` applies domain progress rules consistently (`100%` on `completed`, `50%` on reopen) across drag-and-drop, dropdown, and List View.
2. **False success toast when store returns `null` (`ProjectBoardView.tsx:56-65`, `WorkloadPage.tsx:75-85`):**
   - *Issue:* When `updateTaskApi` returned `null` (e.g., Member role perspective guard blocking a drag of another member's task), `ProjectBoardView` still fired a success toast.
   - *Fix:* Guarded `addToast({ ..., type: 'success' })` behind `if (updated)` in both `ProjectBoardView.tsx` and `WorkloadPage.tsx`.

---

## 3. Live Browser Verification Results (`http://localhost:5176` + `http://localhost:3002`)
- **AC-3.1 (Cross-View Consistency):**
  - Created `"Verify US03 Sync"` (`MKT-216`, `POST /api/tasks` `201`, header pill `4/12 (33%)` → `4/13 (31%)`).
  - Confirmed `"Verify US03 Sync"` rendered consistently across **List**, **Board (`Cần làm`)**, **Calendar (`12/11/2026`)**, and **Smart Timeline**.
  - Verified search filter (`"Verify US03 Sync"`) filtered all 4 views consistently, and clearing filters restored all items.
  - Verified project switching (`MKT-02` → `WEB-01` → `MKT-02`) and parent-child hierarchy (`MKT-203` → `MKT-203.1`, `MKT-203.2`) remained intact.
  - Verified deletion via `TaskDetailDrawer` (`DELETE /api/tasks/:id` `200`) removed `MKT-216` across all 4 views and after full page reload (`4/12 (33%)`).
- **AC-3.2 (Kanban Drag-and-Drop, Dropdown, Progress, Metrics, Member Guard, Failure Handling):**
  - **Actual HTML5 Drag-and-Drop (`MKT-216`):**
    - `Cần làm` → `Đang thực hiện`: `PUT /api/tasks/:id` `200`, success toast shown.
    - `Đang thực hiện` → `Hoàn thành`: `PUT` `200`, progress → `100%`, header pill immediately updated `4/13 (31%)` → `5/13 (38%)`.
    - `Hoàn thành` → `Đang thực hiện`: `PUT` `200`, progress reset `100%` → `50%`, header pill immediately updated `5/13 (38%)` → `4/13 (31%)`.
  - **Card Status Dropdown (`<select>`):**
    - `Đang thực hiện` → `Hoàn thành` (`100%`, `5/13 (38%)`, `200`) → `Cần làm` (`50%`, `4/13 (31%)`, `200`).
    - Rapid consecutive changes `Cần làm` → `Đang thực hiện` → `Chờ duyệt` (`200`, `200`) persisted in SQLite (`review`, `50%`) across page reload and all 4 views.
  - **Member Perspective Guard:** Switched to `"Thành viên"` (`Nguyễn Phương Lan`), dragged `MKT-207` (assigned to `Lê Thanh Bình`) to `Đang thực hiện` → `0` `PUT` requests, card stayed in `Cần làm`, no false success toast.
  - **Backend Failure Handling:** Stopped Lab 03 backend (`3002`), changed `MKT-207` dropdown on Board → `PUT` returned `500`, error toast `"Cập nhật trạng thái thất bại · API request failed (500)"` appeared, no false success toast, `MKT-207` stayed in `Cần làm`, metrics remained `4/12 (33%)`.
- **Targeted US-02 Regression Check — Action Center Reassign (`/dashboard`):**
  - Opened Smart Impact Preview for `[WEB-103]`, switched to **Phương án B (Chuyển Người phụ trách)**, reassigned `Hoàng Anh Tuấn` → `Phạm Thu Hương` (`PUT /api/tasks/batch` `200`, `Việc của tôi` `3 → 4`, `TH` `12.7h/40h → 26.4h/40h`).
  - Verified **Undo** (`200`), **Redo** (`200`), reload persistence, and final **Undo** (`200`) restoring clean state without Reset Demo.

---

## 4. US-03 Acceptance Criteria Checklist

| AC ID | Implementation Evidence | Relevant Source Files | Verification Method | Actual Result | Status |
|---|---|---|---|---|---|
| **AC-3.1** (Multi-View State & Filter Consistency) | Shared Zustand cache (`projects`, `tasks`) hydrated from SQLite + shared filters in `ProjectsPage.tsx` | `src/features/projects/ProjectsPage.tsx`, `ProjectListView.tsx`, `ProjectBoardView.tsx`, `ProjectCalendarView.tsx`, `SmartTimelineView.tsx` | Live browser (`5176`/`3002`) across all 4 views + reload | Create, edit, status change, search filter, project switch, hierarchy, and delete reflected consistently across List, Board, Calendar, and Smart Timeline | **PASS** |
| **AC-3.2** (Kanban Moves, Metrics & Persistence) | HTML5 drag-and-drop & status `<select>` in `ProjectBoardView.tsx` delegating to `updateTaskApi` (`PUT /api/tasks/:id`) | `src/features/projects/ProjectBoardView.tsx`, `src/store/useAppStore.ts`, `server/src/routes/tasks.ts` | Live browser (`5176`/`3002`) drag-and-drop + dropdown + rapid changes + reload + offline test | Drag-and-drop & dropdown updated status, `100%`/`50%` progress, and header metrics immediately, persisted in SQLite, enforced Member guard, and rejected failed API moves cleanly | **PASS** |

---

## 5. Remaining Limitations
- Authentication and server-side authorization (`US-06`) remain deferred; the Member perspective guard is a frontend demo guard only.
- `User`, `undoStack`/`redoStack`, and UI preferences remain in `localStorage`.
- Formal automated E2E/integration test suite expansion is reserved for Lab 04.
