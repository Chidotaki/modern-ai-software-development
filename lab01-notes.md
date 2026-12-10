# Lab 01 — Session 1, Part C Notes

## Comparison Table

| Question | Vague prompt (`team-board-vague`) | Structured prompt (`team-board-structured`) |
|---|---|---|
| Stack chosen | React 19 (`^19.0.0`), TypeScript, Vite, `lucide-react`, Express (`^4.21.2`), Node.js JSON file persistence (`data/board.json`) | React 19 (`^19.0.0`), TypeScript, Vite (`port: 5174`, `strictPort: true`), browser `localStorage`, plain CSS |
| Files created | 20 files (excluding `node_modules/` and `dist/`): 5 root/config files (`package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`), 3 backend files (`server/*.js`), 10 frontend files (`src/**/*`), 1 data file (`data/board.json`), 1 test file (`tests/board.test.js`) | 10 files (excluding `node_modules/` and `dist/`): 5 root/config files (`package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`) + 5 source files (`src/types.ts`, `src/storage.ts`, `src/App.tsx`, `src/styles.css`, `src/main.tsx`) |
| Requirements met (out of 5) | N/A for Part A (no explicit 5-item checklist was given in the vague prompt); if evaluated against Part B's 5 core constraints (localStorage-only, 3 columns, 80-char title limit, <=5 source files, no UI/icon library), it only satisfies creating/moving tasks with persistence and responsive CSS. | 5 / 5 (React+Vite+TS with `localStorage`, 3 columns `To do`/`Doing`/`Done`, required fields + empty/whitespace/`>80`-char title rejection, reload persistence, <=5 source files with plain CSS on port `5174` `strictPort: true`). |
| Bugs you found | 0 bugs observed in `tsc --noEmit`, `tests/board.test.js` (3/3 API tests), or `vite build`. *Requires manual verification:* interactive UI behavior in a live browser was not tested in Part A. | 0 bugs observed in `tsc --noEmit` or live browser verification at `http://localhost:5174`. *Requires manual verification:* mobile-viewport CSS media query (`@media (max-width: 820px)`) and HTML5 drag-and-drop were not explicitly exercised in the automated browser check. |
| Fixes you had to ask for | 0 | 0 (the Part B specification was re-sent once to remove Git initialization prior to approval, not to fix a code bug). |

---

## Unexpected Decisions Made by the Agent in Part A (`team-board-vague`)

Because the Part A prompt (`"make me a team task board app"`) left architecture, persistence, and scope unspecified, the agent made several unrequested architectural and feature decisions:

1. **Added a full Express backend and disk JSON store:** Created `team-board-vague/server/index.js` (lines 1–17), `team-board-vague/server/app.js`, and `team-board-vague/server/store.js` instead of a client-only app, defaulting the server to port `3000` (`server/index.js:10`) and proxying `/api` from Vite on port `5173` (`team-board-vague/vite.config.ts:6-13`).
2. **Pre-seeded fake team members, tasks, and activity data:** `team-board-vague/server/store.js:15-160` initializes `data/board.json` with 4 sample members (`Maya Lin`, `Alex Rivera`, `Samir Patel`, `Chloe Kim`), 5 sample tasks (`TSK-1` through `TSK-5`), and 2 activity entries.
3. **Added unrequested features and an icon library:** Installed `lucide-react` (`team-board-vague/package.json:16`) and implemented 4 columns (`To Do`, `In Progress`, `In Review`, `Done` at `server/store.js:5-10`), priorities, tags, due dates, subtasks, comments, an `"Acting as"` user switcher, a team management modal (`src/components/TeamModal.tsx`), and an activity drawer (`src/components/ActivityDrawer.tsx`).
4. **Added an automated backend test suite:** Created `team-board-vague/tests/board.test.js` using `node:test`.

---

## Evidence of Incorrect Assumptions or Discrepancies

- **No maximum title length enforcement in Part A:** `team-board-vague/server/store.js:203-209` only checks that `title.trim()` is non-empty and does not enforce an 80-character limit.
- **Column count and naming discrepancy:** Part A uses 4 columns with IDs `'todo'`, `'in_progress'`, `'review'`, `'done'` (`team-board-vague/server/store.js:5-10`), whereas Part B specifies 3 columns `'todo'` (`To do`), `'doing'` (`Doing`), and `'done'` (`Done`) (`team-board-structured/src/types.ts:16-20`).
- **Port configuration discrepancy:** Part A uses Vite's default port `5173` without `strictPort` (`team-board-vague/vite.config.ts:7`) and Express on port `3000` (`team-board-vague/server/index.js:10`), whereas Part B enforces port `5174` with `strictPort: true` (`team-board-structured/vite.config.ts:6-9`).
- **Character-count UI label vs. validation in Part B (minor UX note):** In `team-board-structured/src/App.tsx:61`, the live counter displays `title.trim().length`, which matches `validateTaskTitle` in `team-board-structured/src/storage.ts:6-15` (which also validates `rawTitle.trim().length`). That means leading/trailing spaces are not counted toward the 80-character limit; if raw un-trimmed length were ever desired, both lines would need to be aligned.

---

## React Version Used in Part B (`team-board-structured`)

- **Declared range:** `"react": "^19.0.0"` and `"react-dom": "^19.0.0"` in `team-board-structured/package.json:12-13`.
- **Actual installed version:** **`19.3.1`**, verified in `team-board-structured/node_modules/react/package.json:7`.

---

## Deprecated React APIs Used in Part B

**None.** Every React and ReactDOM API used in `team-board-structured` is current in React 19:

- **`StrictMode`** (`team-board-structured/src/main.tsx:1,7`) and **`createRoot`** from `react-dom/client` (`team-board-structured/src/main.tsx:2,6`):
  - Per the official React documentation (`react.dev`), `createRoot` is the current root-mounting API that replaced the removed `ReactDOM.render`, and `StrictMode` remains supported in React 19.
- **`useState`** and **`useEffect`** (`team-board-structured/src/App.tsx:1,6-16`):
  - Both hooks are standard, non-deprecated React 19 APIs.
- **`type FormEvent`** (`team-board-structured/src/App.tsx:1,18`):
  - A TypeScript type import from `@types/react` (`^19.0.10`), not a deprecated runtime React API.
- **Removed/deprecated APIs absent:** No occurrences of `ReactDOM.render`, `ReactDOM.hydrate`, `unmountComponentAtNode`, `findDOMNode`, string refs, `defaultProps` on function components, or legacy context (`contextTypes` / `getChildContext`) exist in `team-board-structured/src/`.

---

## Reflection: Vague vs. Structured Prompts

- **Vague prompt (`team-board-vague`):** Produces an expansive, feature-rich application quickly, but the agent fills every ambiguity with its own assumptions (adding a Node/Express backend, extra UI components, extra dependencies, and 20 files). While impressive, it is harder to constrain, review, and align with exact course or team requirements.
- **Structured prompt (`team-board-structured`):** Explicit constraints (tech stack, `localStorage` only, 3 exact columns, 80-character validation rules, `<= 5` source files, plain CSS, port `5174`, and a plan-then-approve gate) kept the implementation minimal, predictable, and 100% aligned with the specification. Clear acceptance criteria and edge cases also made verification concrete and repeatable.
