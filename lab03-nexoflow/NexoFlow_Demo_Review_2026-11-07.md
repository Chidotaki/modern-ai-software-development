# NexoFlow frontend demo — Technical & UX review

**Date:** 2026-11-07  
**Input:** `ProjectManagement-Demo.zip`  
**Scope:** Source code and bundled screenshots/documents. TypeScript compilation (`tsc -b`) succeeded. Rebuilding Vite from this archive in Linux was blocked because the bundled Windows `node_modules` lacks the Linux Rollup native package. The archived `dist/` is present. Browser automation in this review environment returned `ERR_BLOCKED_BY_ADMINISTRATOR`, so the author's claimed browser E2E PASS statuses could not be independently replayed here. The source-level state scenarios below were executed directly in Node using a transpiled copy of the project's actual functions.

## Summary

- Five primary modules exist with meaningful implementation: Projects, Dashboard, Reports, Workload, Roadmap.
- Projects has List, Board, Calendar and Structured Smart Timeline.
- Shared Zustand state, templates, Vietnamese UI, workload calculations, schedule-preview and undo/redo exist in source.
- The demo is a strong **functional frontend prototype**, not production-ready application.
- Before a mentor demo, fix the highest-severity consistency and UX issues below.

## P0 — functional/data correctness

### P0-01 — Cancel dependency/schedule preview leaves a new dependency behind

**Files:** `src/store/useAppStore.ts`, actions `addTaskDependency`, `cancelScheduleConflictPreview`.

Reproduced with existing Marketing sample tasks: choose MKT-211 as predecessor and MKT-205 as successor. Adding the predecessor succeeded; the scheduling impact preview contained three changes. Calling `cancelScheduleConflictPreview()` cleared the modal but did **not** remove the newly created dependency. Hence, user cancellation leaves a predecessor relation that may violate Finish-to-Start dates. Treat dependency creation and schedule adjustment as an atomic confirmed operation, or present a clear explicit choice to retain the new dependency without moving dates and mark it invalid. The default 'Cancel' should not unexpectedly persist a newly created relation.

### P0-02 — Cross-project Finish-to-Start dependencies accepted despite scoped model

**Files:** `src/store/useAppStore.ts`, `addTaskDependency`.

Reproduced by assigning a task from `proj-mkt` as predecessor to a task from `proj-web`: returned `{ok: true}` and stored the relationship. This contradicts the proposed basic in-project FS scope; the scheduling preview can then affect another project and bypass intended project boundaries. Either reject cross-project links with an informative message, or explicitly model cross-project permission/ownership and test propagation across projects.

### P0-03 — Deleting a parent task can orphan deeper descendants

**File:** `src/store/useAppStore.ts`, `deleteTask`.

Created a grandchild beneath an existing subtask, then deleted the grandparent. The grandchild remained in store pointing at a missing parent. Use recursive descendant deletion (with confirmation), or prevent deeper-than-one-level nesting consistently across UI and state actions. Clean dependency references to every removed descendant.

## P1 — UX/feature completeness

### P1-01 — Mobile Gantt not yet demonstrated as a touch-friendly timeline

**Files:** `src/features/projects/SmartTimelineView.tsx`, screenshots `14-mobile-390-projects.png` and `15-mobile-390-timeline.png`.

Both screenshots are byte-identical and show only the upper section of the Projects page, not an actual visible timeline interaction. Source code uses `onMouseDown` for drag and resize and auto-enables a mobile-safe mode; no explicit pinch/touch gesture handler was found in the timeline component. Mobile-safe browsing is sensible, but mobile swipe/pinch behavior and task editing need genuine-device evidence and clear acceptance criteria. Do not claim pinch-to-zoom works before verification.

### P1-02 — Excel export is HTML content with a `.xls` suffix

**File:** `src/features/reports/ReportsPage.tsx`, `handleExportExcel`.

The implementation builds an HTML `<table>`, wraps it in `application/vnd.ms-excel`, and downloads it as `.xls`. This is not a native XLS/XLSX workbook; some Excel versions may warn about file format/content mismatch. Implement a valid `.xlsx` export or label the current output accurately as an HTML-based spreadsheet-compatible export. `window.print()` is a print/save-as-PDF workflow, not direct programmatic PDF export; label accordingly.

### P1-03 — The default Projects screen is crowded for new users

**Evidence:** `screenshots/01-projects-list.png`, `05-smart-timeline.png`.

The sidebar project list, horizontal project switcher, project detail card, view switcher, filter bar, Quick Add bar and many task columns are all present by default. Revisit Progressive Disclosure: minimal default task columns, optional advanced table columns, consolidated duplicate project navigation, one primary contextual action, clear secondary tools. Preserve capabilities; reduce default visual load.

### P1-04 — Dynamic scheduling and task progress need explicit assumptions

**Files:** `src/utils/calculations.ts`, `src/store/useAppStore.ts`.

Workload distributes *total estimated hours* across scheduled working days for all tasks not marked complete (even if task progress is >0); this is a coherent simplification but cannot be presented as actual remaining work. Project health currently depends mainly on overdue/blocked task counts; make its semantics explicit and avoid conflating it with baseline/date commitments. Explain the 'demo date' fixed at `2026-11-07` and how real time would work when converted into a product.

## Verification performed

1. Inspected source tree and the screenshots supplied by Antigravity.
2. Ran TypeScript project checking successfully (`node node_modules/typescript/bin/tsc -b`).
3. Attempted full build; Vite failed because Linux-specific Rollup module is absent from the Windows-bundled dependencies. This is an environment mismatch, not evidence of a source-code error. Normal `npm ci && npm run build` should be re-run on the developer machine.
4. Attempted independent browser automation of the packaged `dist/` with Chromium/Playwright; browser navigation was blocked by administrator policy in this environment. Thus browser E2E was *not* independently verified here.
5. Executed source-level store scenarios for (a) cross-project dependency, (b) cancel preview persistence, (c) recursive deletion; reproduced the three P0 findings above.

## Recommended next step

Do **not** rewrite or reskin the project. First fix P0-01–03, then P1-01–03. Add targeted automated tests for the reproduced failures and a short, evidence-backed mobile Gantt validation. Only then polish the streamlined, LiveLine-inspired default experience. Continue retaining all five modules.
