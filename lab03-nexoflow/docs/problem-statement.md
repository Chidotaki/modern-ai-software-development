# Problem Statement – NexoFlow

**Product:** NexoFlow – Project and Resource Management Platform  
**Philosophy:** *Simple by Default, Powerful When Needed*  
**Context:** Individual learning project for the Modern AI Software Developer course (Phase 0).  
**Primary Reference:** Existing NexoFlow frontend prototype (`README.md`, `ACTION_CENTER_DESIGN.md`, `src/`).

## Target Users

- **Students** organizing academic projects, coursework milestones, and group deliverables.
- **Individual developers** planning side projects, software roadmaps, and personal task schedules.
- **Small teams** coordinating multi-phase projects, deadlines, and weekly resource capacity without enterprise tool complexity.

## User Pain Points

1. **Setup overhead in enterprise tools:** Traditional project management suites require extensive workflow configuration before users can start tracking work.
2. **Disconnected planning and execution:** Without synchronized List, Kanban, Calendar, and Gantt Timeline views, schedule changes and Finish-to-Start dependencies easily become inconsistent.
3. **Lack of real persistence in the frontend prototype:** The existing NexoFlow prototype stores all data in browser `localStorage` (`nexoflow-pm-demo-v1`), which cannot persist across browsers/environments, lacks server-side validation, and cannot support future multi-user authentication.

## Proposed Solution

Incrementally transform the existing high-fidelity NexoFlow frontend prototype into a full-stack application—starting in Lab 02 by introducing a Node.js + Express + TypeScript + Prisma + SQLite backend with Zod validation for persistent Project Management (`US-01`), while preserving all existing UI, UX, and prototype capabilities.

## Product Value Proposition

- **Simple by Default:** Template-first project creation (6 business templates) and progressive disclosure let users start immediately.
- **Powerful When Needed:** Smart Timeline with FS dependency conflict previews, Guided Action Center with Smart Impact Preview, Workload balancing, and live Reports remain intact.
- **Incremental Full-Stack Foundation:** Real SQLite persistence for projects establishes clean API contracts and validation without breaking existing workflows.

## Main User Workflows

1. **Project Setup:** Create a project from a template (`CreateProjectModal`), edit metadata/status, or delete a project with confirmation (`ProjectsPage`).
2. **Task Execution:** Add tasks/subtasks (`QuickAddTaskBar`), manage details (`TaskDetailDrawer`), and work across List, Board, Calendar, and Smart Timeline views.
3. **Monitoring & Resolution:** Review KPIs and resolve overdue/blocked/overload issues in `Dashboard` + `Action Center`, rebalance hours in `Workload`, and export `Reports` (CSV/XLSX/Print).

## Risks and Open Questions

- **Temporary hybrid persistence:** During Lab 02, `Project` records live in SQLite while `Task`, `User`, and schedule history remain in `localStorage`. Keeping cross-feature mutations (Action Center `endDate`/`memberIds`, Undo/Redo, Reset Demo Data) synchronized requires explicit API handling.
- **Database portability:** Local development uses SQLite, with a PostgreSQL migration planned for Lab 09; Prisma schema types must remain portable.
- **Open questions:**
  1. When `Task` migrates to Prisma in Lab 03, should `ProjectPhase` be normalized into its own relational table or remain JSON?
  2. When authentication (`US-06`) is introduced, how should legacy unowned projects be assigned to an initial owner?
