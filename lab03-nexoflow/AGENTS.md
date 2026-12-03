# AGENTS.md – NexoFlow (Lab 03)

## 1. Product Overview & References
**NexoFlow – Project and Resource Management Platform** (*"Simple by Default, Powerful When Needed"*).
- Product docs: [README.md](./README.md), [docs/problem-statement.md](./docs/problem-statement.md), [docs/PRD.md](./docs/PRD.md), [ACTION_CENTER_DESIGN.md](./ACTION_CENTER_DESIGN.md), [docs/notes/us-02-verification.md](./docs/notes/us-02-verification.md), [docs/notes/us-03-verification.md](./docs/notes/us-03-verification.md), [docs/notes/lab04-verification.md](./docs/notes/lab04-verification.md).
- Current scope: **US-01**, **US-02**, **US-03**, and **Lab 04** (automated unit + backend integration tests and GitHub Actions CI) are implemented in `lab03-nexoflow`; **US-04 through US-06** remain pending/deferred.

## 2. Technology Stack
- **Frontend (root `src/`):** React 18, TypeScript, Vite (`http://localhost:5176`, `strictPort: true`), Tailwind CSS, Zustand (cache & UI state), React Router v6, `@dnd-kit`, Recharts, `date-fns`, `xlsx`, `lucide-react`.
- **Backend (`server/` npm workspace):** Node.js, Express, TypeScript (`strict: true`, `http://localhost:3002`), Prisma ORM, SQLite (`server/prisma/dev.db`; PostgreSQL planned for Lab 09), Zod validation.
- **Temporary Hybrid Persistence:** SQLite is authoritative for `Project` and `Task` (61 canonical demo tasks across 5 demo projects). `User`, `undoStack`, `redoStack`, and UI preferences remain in `localStorage` (`nexoflow-pm-demo-v1`).

## 3. Project Structure
```text
lab03-nexoflow/
├── src/                  # Existing NexoFlow React frontend (preserved at root)
│   ├── api/              # projects.ts, tasks.ts, migration.ts
│   ├── components/       # Layout, forms (CreateProjectModal, TaskDetailDrawer), timeline, common
│   ├── features/         # projects, dashboard, reports, workload, roadmap, my-tasks
│   ├── models/types.ts   # Authoritative frontend domain types
│   ├── store/            # Zustand store (FIFO write queue) + Vitest regression tests (24 tests)
│   └── utils/            # Business calculations & Excel export
├── server/               # Express + Prisma + Zod backend workspace (port 3002)
│   ├── prisma/           # schema.prisma (AppMeta, Project, Task), migrations/, seed.ts
│   └── src/              # app.ts, index.ts, routes/ (projects.ts, tasks.ts), lib/, data/, middleware/
├── docs/                 # problem-statement.md, PRD.md, notes/us-02-verification.md
├── AGENTS.md
└── package.json          # Root package + npm workspace ("server")
```

## 4. Commands
### Implemented Commands (from `lab03-nexoflow/`)
- `npm install` — Install root and `server` workspace dependencies
- `npm run dev:server` — Start Express API on `http://localhost:3002`
- `npm run dev:client` — Start Vite frontend on `http://localhost:5176` (`npm run dev` also runs Vite)
- `npm run build` — Build both backend (`server`) and frontend (`dist/`)
- `npm run typecheck` — Type-check backend and frontend
- `npm test` — Run all 34 Vitest tests (24 regression + 3 unit + 7 isolated backend API integration tests)
- `npm run db:migrate` — Apply Prisma migrations in `server/`
- `npm run db:generate` — Generate Prisma Client in `server/`
- `npm run db:seed` — Explicitly seed 5 demo projects + 61 demo tasks into SQLite (tracked once in `AppMeta`)
- **CI Workflow:** `../.github/workflows/nexoflow-ci.yml` runs `npm ci`, `db:generate`, `npm test`, `npm run typecheck`, and `npm run build` on Node 22.

### Planned Commands (Not Yet Implemented)
- `npm run lint` — ESLint / formatter checks (planned for a later lab)

## 5. Coding, API & UI Preservation Conventions
- Use TypeScript strict mode (`strict: true`) for all backend code; validate all incoming API payloads and `:id` params with **Zod**.
- Return consistent `{ "error": "message" }` JSON responses with accurate HTTP status codes (`400`, `404`, `409`, `500`).
- SQLite is authoritative for `Project` and `Task`; never persist `projects` or `tasks` in `localStorage` as a competing store, and never silently treat failed API calls as local successes.
- Keep business rules centralized in the domain/store layer. UI components must not duplicate or override existing domain transition rules. Display success feedback only after confirmed successful operations.
- **UI/UX Preservation:** Preserve NexoFlow's Tailwind design system, navigation, animations, Vietnamese business terminology, and existing prototype features.

## 6. Security Requirements
- Never expose or commit secrets, `.env`, `server/.env`, or local `*.db` files (use `.env.example`).
- Authentication and authorization (`US-06`) are deferred; do not represent Lab 03 as production-ready.

## 7. Agent Workflow Rules
1. Read `AGENTS.md` and inspect existing code/docs before making changes.
2. Prefer extending existing functionality over rewriting it; preserve the original product identity.
3. Present a plan before multi-file changes and wait for explicit approval before implementing.
4. Implement only approved requirements and avoid unrelated refactoring or unnecessary dependencies.
5. Never expose or commit secrets; never perform Git write operations when restricted.
6. Report actual verification results; never fabricate test results or implementation evidence.
7. Keep documentation (`README.md`, `AGENTS.md`, `docs/`) consistent with the actual implementation.
