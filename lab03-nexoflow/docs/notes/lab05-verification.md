# Lab 05 Verification Report – Commands, Subagents & MCP

**Project:** NexoFlow (`lab03-nexoflow`) | **Scope:** Agreed provisional Lab 05 (official instructions unavailable locally)  
**Branch:** `feat/lab05-automation` (no Git write operations performed by agent)

## 1. Lab Objectives
Automate repeatable NexoFlow verification and diff review using Antigravity's native workspace skill format, demonstrate focused read-only subagent delegation, and evaluate GitHub MCP integration without modifying product code, tests, or Git state.

## 2. Created Reusable Workflows (Workspace Skills)
Antigravity deprecates `.agents/workflows/*.md` in favor of workspace skills (`.agents/skills/<name>/SKILL.md`), which provide first-class `/<name>` slash-command invocation and hierarchical discovery from `D:\AI_course` and `lab03-nexoflow`.
- `.agents/skills/verify/SKILL.md` — Invoke via `/verify` (or ask to run NexoFlow verification). Runs `npm test`, `npm run typecheck`, and `npm run build` in `lab03-nexoflow` without modifying code or Git state.
- `.agents/skills/review/SKILL.md` — Invoke via `/review` (or ask to review the current Git diff). Uses read-only Git diff commands to review changed files by severity with `file:line` references.

## 3. Actual Workflow Execution Results (Verified)
- **`/verify` (executed once in `lab03-nexoflow`):**
  - `npm test`: **34 / 34 passed** across 3 files (`17.11s`, exit `0`).
  - `npm run typecheck`: **Passed** (`0` errors across `server` and frontend, exit `0`).
  - `npm run build`: **Passed** (`server` `tsc` + `vite build` in `15.88s`, exit `0`).
- **`/review` (read-only diff check on staged `feat/lab05-automation` changes):**
  - Staged files reviewed (`git diff --cached`): `.agents/skills/review/SKILL.md`, `.agents/skills/verify/SKILL.md`, `lab03-nexoflow/docs/notes/lab05-verification.md` (`git diff` unstaged: `0`; `lab01-notes.md` untracked).
  - Findings: **High / Medium:** None. **Low (2):** Prior draft of `lab05-verification.md` listed `main` and pre-staging diff state (both updated in this revision).

## 4. Subagent Delegation & Findings (Verified)
- **Subagent:** `research` (`Integration Test Reviewer`, ID `96295271-3ea3-41e4-9e6a-8c266e56c957`), read-only review of `server/src/__tests__/tasks.api.test.ts`.
- **Confirmed Strengths:** Temp SQLite `DATABASE_URL` is set before Prisma imports (`dev.db` untouched); `IT-06` triggers a genuine mid-transaction SQLite `P2002` rollback; `afterAll` closes HTTP, disconnects Prisma, and removes `-journal`/`-wal`/`-shm` sidecars.
- **Findings (not fixed per Lab 05 scope):**
  - **High:** None.
  - **Medium:** Test-order coupling in `IT-06` (`tasks.api.test.ts:254`, also `IT-02:131`, `IT-03:143`) — relies on `t-int-1` from `IT-01:101`; running `IT-06` standalone fails to trigger `P2002`.
  - **Low:** Missing `try/finally` in `afterAll` (`:81-97`); silent `catch {}` around `fs.unlinkSync` (`:90-94`); `process.env.DATABASE_URL` not restored after tests (`:35`).
- **Assessment:** Valid, actionable review with accurate line references; the Medium coupling finding is worth fixing in a future test-hardening task.

## 5. MCP Demonstration (Verified – Read-Only GitHub MCP)
- **Server:** Official `ghcr.io/github/github-mcp-server` via Docker Stdio (`stdio --read-only --toolsets=default,actions`), configured in `%USERPROFILE%\.gemini\config\mcp_config.json` (no credentials exposed or committed).
- **MCP Call 1 (`github/list_pull_requests`):** Retrieved merged Lab 04 PR **#3** (`test(lab04): automated testing and continuous integration`, `feat/lab04-testing-ci` → `main`, `merged: true` at `2026-12-03T07:31:00Z`, `https://github.com/Chidotaki/modern-ai-software-development/pull/3`).
- **MCP Call 2 (`github/actions_list`, `method: "list_workflow_runs"`, `resource_id: "nexoflow-ci.yml"`):** Retrieved **NexoFlow CI** runs (`4/4` `completed` / `success`), including PR #3 Run `#2` (`47058395329`, `pull_request`, `6c78714`), merge Run `#3` (`47058567570`, `push` `main`, `72eaffd`), and report Run `#4` (`47059318432`, `push` `main`, `6fa19a0`).

## 6. Remaining Limitations & Lessons Learned
- **Remaining Limitations:** Official Lab 05 course instructions were unavailable locally (agreed provisional scope used); Lab 05 commit/PR on `feat/lab05-automation` remains a manual Git step.
- **Lessons Learned:** Inspecting Antigravity's customization docs prevented creating deprecated `.agents/workflows/*.md` files; scoping a read-only subagent to one test file surfaced a real standalone-execution coupling bug; Docker-based `github-mcp-server` requires explicit `stdio` plus `--toolsets=default,actions` to expose Actions CI runs in read-only mode.
