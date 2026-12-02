# AGENTS.md – NexoFlow

## 1. Product Overview & References
**NexoFlow – Project and Resource Management Platform** (*"Simple by Default, Powerful When Needed"*).
- Product docs: [README.md](./README.md), [docs/problem-statement.md](./docs/problem-statement.md), [docs/PRD.md](./docs/PRD.md), [ACTION_CENTER_DESIGN.md](./ACTION_CENTER_DESIGN.md).
- Lab 02 scope: Persistent backend CRUD for `Project` (`US-01`) via SQLite/Prisma while preserving all existing frontend prototype features (`Task`, `User`, `Smart Timeline`, `Action Center`, `Workload`, `Reports`, `Roadmap`).

## 2. Technology Stack
- **Frontend (root `src/`):** React 18, TypeScript, Vite (`localhost:5175`, `strictPort: true`), Tailwind CSS, Zustand, React Router v6, `@dnd-kit`, Recharts, `date-fns`, `xlsx`, `lucide-react`.
- **Backend (`server/` npm workspace):** Node.js, Express, TypeScript (`strict: true`), Prisma ORM, SQLite (`server/prisma/dev.db`; PostgreSQL planned for Lab 09), Zod validation.

## 3. Project Structure
```text
lab02-nexoflow/
├── src/                  # Existing NexoFlow React frontend (preserved at root)
│   ├── api/projects.ts   # Typed HTTP client for /api/projects
│   ├── components/       # Layout, forms, timeline modals, common UI
│   ├── features/         # projects, dashboard, reports, workload, roadmap, my-tasks
│   ├── models/types.ts   # Authoritative frontend domain types
│   ├── store/            # Zustand store + Vitest regression tests
│   └── utils/            # Business calculations & Excel export
├── server/               # Express + Prisma + Zod backend workspace (port 3001)
│   ├── prisma/           # schema.prisma, migrations/, seed.ts
│   └── src/              # app.ts, index.ts, routes/projects.ts, middleware/, lib/
├── docs/                 # problem-statement.md, PRD.md
├── AGENTS.md
└── package.json          # Root package + npm workspace ("server")
```

## 4. Commands
### Implemented Commands (from `lab02-nexoflow/`)
- `npm install` — Install root and `server` workspace dependencies
- `npm run dev:server` — Start Express API on `http://localhost:3001`
- `npm run dev:client` — Start Vite frontend on `http://localhost:5175` (`npm run dev` also runs Vite)
- `npm run build` — Build both backend (`server`) and frontend (`dist/`)
- `npm run typecheck` — Type-check backend and frontend
- `npm test` — Run existing Vitest regression suite (`src/store/__tests__/p0-regressions.test.ts`)
- `npm run db:migrate` — Apply Prisma migrations in `server/`
- `npm run db:generate` — Generate Prisma Client in `server/`
- `npm run db:seed` — Explicitly seed the 5 demo NexoFlow projects into SQLite (idempotent)

### Planned Commands (Not Yet Implemented)
- `npm run lint` — ESLint / formatter checks (planned for a later lab)
- Backend automated test suite expansion (planned for Lab 04)

## 5. Coding, API & UI Preservation Conventions
- Use TypeScript strict mode (`strict: true`) for all new backend code.
- Validate all incoming API payloads and `:id` params with **Zod**; return consistent `{ "error": "message" }` JSON responses with accurate HTTP status codes (`400`, `404`, `500`).
- SQLite is the authoritative source of truth for `Project`; do not persist `projects` in `localStorage` as a competing source of truth, and do not silently treat failed API calls as local successes.
- **UI/UX Preservation:** Preserve NexoFlow's Tailwind design system, navigation, animations, Vietnamese business terminology, and existing prototype features. Never replace NexoFlow with a generic CRUD UI.

## 6. Security Requirements
- Never expose or commit secrets, `.env`, `server/.env`, or local `*.db` files (use `.env.example`).
- Authentication and authorization (`US-06`) are deferred; do not represent Lab 02 as production-ready.

## 7. Agent Workflow Rules
1. Read `AGENTS.md` and inspect existing code/docs before making changes.
2. Prefer extending existing functionality over rewriting it; preserve the original product identity.
3. Present a plan before multi-file changes and wait for explicit approval before implementing.
4. Implement only approved requirements and avoid unrelated refactoring or unnecessary dependencies.
5. Never expose or commit secrets; never perform Git operations when restricted by the user.
6. Report actual verification results; never fabricate test results or implementation evidence.
7. Keep documentation (`README.md`, `AGENTS.md`, `docs/`) consistent with the actual implementation.
