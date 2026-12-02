# Product Requirements Document (PRD) – NexoFlow

**Product:** NexoFlow – Project and Resource Management Platform  
**Philosophy:** *Simple by Default, Powerful When Needed*  
**References:** [Problem Statement](./problem-statement.md), [README.md](../README.md), [ACTION_CENTER_DESIGN.md](../ACTION_CENTER_DESIGN.md)

---

## 1. Overview & Architecture Transition

NexoFlow is a full-stack project and resource management platform evolved incrementally from an existing React + TypeScript + Tailwind + Zustand frontend prototype.

**Temporary Hybrid Architecture (Lab 02):**
- **Backend-managed (Authoritative in SQLite via Prisma):** `Project` entities (including `phases` and `memberIds`) via `/api/projects`.
- **Frontend-managed (Prototype `localStorage` until later labs):** `Task`, `User`, `ProjectTemplate`, `undoStack`, `redoStack`, and UI preferences.

---

## 2. Target Users & User Roles

- **Unauthenticated User (applicable until authentication is implemented):** Uses the local application directly with simulated role perspectives (`manager` / `member`) and user switching in `AppLayout`.
- **Project Manager / Owner (US-06, planned):** Authenticated user who owns projects, manages schedules/resources, and controls project membership.
- **Team Member (US-06, planned):** Authenticated collaborator who views assigned tasks and updates task progress.

---

## 3. MoSCoW Prioritization

- **Must Have (M) – Course MVP:**
  - **US-01:** Persistent Project Management *(Frontend exists; backend integrated in Lab 02)*
  - **US-02:** Task & Subtask Management *(Frontend functional; backend planned for Lab 03)*
  - **US-03:** Multi-View Execution & Kanban Board *(Frontend functional; backend planned)*
  - **US-04:** Smart Timeline & Finish-to-Start Dependencies *(Frontend functional; backend planned)*
  - **US-05:** Portfolio Dashboard, Action Center & Workload *(Frontend functional; backend planned)*
  - **US-06:** Authentication & Project Ownership *(Simulated role switcher; backend planned)*
- **Should Have (S):**
  - Live Reports (`ReportsPage`) with CSV, Excel (`.xlsx`), and Print/PDF export *(existing frontend feature)*.
  - Portfolio Roadmap timeline (`RoadmapPage`) *(existing frontend feature)*.
  - Global search across projects and tasks (`AppLayout`) *(existing frontend feature)*.
- **Could Have (C):**
  - Custom user-defined project templates beyond the 6 built-in templates.
  - Persistent user preferences (sidebar collapse, default view) stored per authenticated user.
- **Won't Have (W) – Out of Scope for Course MVP:** See Section 8.

---

## 4. Must User Stories & Acceptance Criteria

### US-01: Persistent Project Management *(Lab 02 Backend Integration)*
As a user, I want to create, view, update, and delete projects backed by a real database so that my projects persist reliably across restarts.

- **AC-1.1 (Retrieve & Persist):**
  - **Given** projects exist in SQLite,
  - **When** the frontend loads and calls `GET /api/projects`,
  - **Then** all persisted projects are displayed with their exact identifiers, metadata, status, phases, and members, and remain intact after restarting both servers.
- **AC-1.2 (Create & Validate):**
  - **Given** a user submits `CreateProjectModal` (or calls `POST /api/projects`),
  - **When** the payload is valid, the API persists the project and returns HTTP `201` before local template tasks are committed;
  - **When** the payload is invalid (empty name, invalid date range `endDate < startDate`, invalid status), the API returns HTTP `400` with `{"error": "..."}` and no partial local state is committed.
- **AC-1.3 (Update, Delete & Not Found):**
  - **Given** an existing project,
  - **When** the user saves edits (`PUT /api/projects/:id`) or confirms deletion (`DELETE /api/projects/:id`),
  - **Then** SQLite updates first before local state changes, deleting a project removes its dependent local tasks only after backend success, and requesting a nonexistent ID returns HTTP `404` with `{"error": "..."}`.

### US-02: Task & Subtask Management *(Frontend Functional; Backend Planned)*
As a user, I want to create, update, and delete tasks and subtasks within a project so that work is broken into trackable deliverables.

- **AC-2.1:** Given an active project, when a user adds a task via `QuickAddTaskBar`, then it is assigned a unique sequential task code and appears across List, Board, Calendar, and Timeline views.
- **AC-2.2:** Given a parent task with subtasks, when the parent task is deleted in `TaskDetailDrawer`, then all descendant subtasks are recursively removed and dependent `predecessorIds` references are cleaned up.

### US-03: Multi-View Execution & Kanban Board *(Frontend Functional; Backend Planned)*
As a user, I want to switch between List, Board, Calendar, and Smart Timeline views and drag tasks across Kanban columns so that I can manage work in the best format.

- **AC-3.1:** Given tasks exist in a project, when switching between List, Board, Calendar, and Smart Timeline, then all views render the same underlying task set and active filters.
- **AC-3.2:** Given a task in `To Do`, when moved to `In Progress` or `Completed` on the Kanban board, then project completion metrics update immediately.

### US-04: Smart Timeline & Finish-to-Start Dependencies *(Frontend Functional; Backend Planned)*
As a user, I want to link tasks with Finish-to-Start (FS) dependencies and preview schedule impacts before committing changes so that project timelines stay valid.

- **AC-4.1:** Given two tasks in different projects or a circular dependency chain, when a user attempts to link them, then the system rejects the dependency with a clear error message.
- **AC-4.2:** Given a schedule change triggers `ScheduleConflictModal`, when the user cancels, then neither dates nor pending dependencies are modified; when confirmed, changes commit atomically and can be undone/redone.

### US-05: Portfolio Dashboard, Action Center & Workload *(Frontend Functional; Backend Planned)*
As a user, I want to inspect portfolio health, resolve detected schedule/overload issues via Smart Impact Preview, and balance team workload.

- **AC-5.1:** Given overdue, blocked, FS-conflict, or overloaded tasks exist, when opening `Dashboard` or `Workload`, then the Action Center lists deterministic issues and accurate weekly capacity utilization.
- **AC-5.2:** Given a user confirms an Action Center reschedule or reassignment that updates a project's `endDate` or `memberIds`, then the project change synchronizes with the backend and supports Undo/Redo.

### US-06: Authentication & Project Ownership *(Simulated Today; Backend Planned)*
As a user, I want to register an account, log in, and own my projects so that unauthorized users cannot view or modify my data.

- **AC-6.1 (Registration):** Given a new user submits a valid unique email and password meeting strength rules, when calling the registration endpoint, then a hashed-password user record is created and HTTP `201` is returned; duplicate emails return HTTP `409`.
- **AC-6.2 (Login & Protected Access):** Given a registered user submits valid credentials, when logging in, then an authenticated session/token is issued; unauthenticated requests to protected project endpoints return HTTP `401`, and attempts to modify another owner's project return HTTP `403` (or `404`).

---

## 5. Initial Data Model

### `Project` *(Persisted in SQLite via Prisma in Lab 02)*
| Field | Type | Validation / Notes |
|---|---|---|
| `id` | `String` (PK) | Preserves string IDs (e.g., `proj-web`, `proj-<timestamp>`) |
| `code` | `String` | Required, trimmed, 1–20 chars |
| `name` | `String` | Required, trimmed, 1–120 chars |
| `description` | `String` | Max 1000 chars, default `""` |
| `industry` | `String` | Required, 1–100 chars |
| `templateId` | `String` | Required, 1–60 chars |
| `status` | `String` | Enum: `planning \| active \| on_hold \| completed` |
| `health` | `String` | Enum: `on_track \| at_risk \| off_track` |
| `startDate` | `String` | `YYYY-MM-DD`, valid calendar date |
| `endDate` | `String` | `YYYY-MM-DD`, valid calendar date, `>= startDate` |
| `managerId` | `String` | Required non-empty user ID |
| `memberIds` | `String` (JSON `string[]`) | Array of non-empty user IDs |
| `color` | `String` | Hex color `#RRGGBB` |
| `phases` | `String` (JSON `ProjectPhase[]`) | Array of `{ id, projectId, name, order, color }` |
| `createdAt` | `String` | `YYYY-MM-DD` or ISO timestamp |
| `updatedAt` | `DateTime` | Prisma `@updatedAt` |

### Prototype Entities *(Frontend `localStorage` in Lab 02; Backend Migration Planned)*
- `Task` (`src/models/types.ts:42-62`), `User` (`src/models/types.ts:15-25`), `ProjectTemplate` (`src/models/types.ts:104-114`).

---

## 6. Measurable Non-Functional Requirements

- **API Latency:** Local `/api/projects` CRUD requests respond in `< 200 ms` under normal single-user load.
- **Persistence Reliability:** 100% of committed project CRUD operations survive backend and browser restarts; deleting all projects leaves 0 projects on restart (no unintended auto-reseeding).
- **Validation & Error Consistency:** 100% of incoming `POST`/`PUT` project payloads and `:id` params are validated with Zod; all API errors return `{"error": "message"}` with accurate HTTP status codes (`400`, `404`, `500`).
- **Regression Safety:** All 24 existing Vitest regression tests (`npm test`) continue to pass without weakening or skipping assertions.
- **Responsiveness:** Existing desktop and mobile (`390px`) layouts remain functional without regressions.
- **Type Safety:** `tsc --noEmit` / `tsc -b` passes cleanly in both frontend and strict-mode backend (`server/`).

---

## 7. Constraints, Assumptions & Limitations

- **Constraints:** Preserve original NexoFlow frontend at root; add Express + TypeScript + Prisma + SQLite + Zod backend under `server/`; frontend on `localhost:5175` (`strictPort: true`), backend on `localhost:3001`.
- **Assumptions:** Single-user local development environment during Lab 02; `DEMO_TODAY = '2026-11-07'` remains the reference date for demo data calculations.
- **Limitations (Lab 02):**
  - No authentication or authorization yet (not production-ready).
  - Tasks, users, and undo/redo history remain in browser `localStorage` until subsequent labs.

---

## 8. Out of Scope (Course MVP)

- Real-time multi-user WebSocket collaboration.
- AI-powered automatic project plan generation.
- External third-party integrations (Jira, Slack, Google Calendar).
- Subscription billing and payment processing.
- Enterprise RBAC/SSO.

*(Note: Existing frontend features such as Smart Timeline, Action Center, Workload, Reports, and Roadmap are preserved in the prototype and must not be removed.)*
