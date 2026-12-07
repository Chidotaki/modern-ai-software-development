---
name: review
description: >-
  Perform a read-only code review of the current Git diff, reporting confirmed
  bugs, regression risks, and maintainability issues by severity with file and
  line references.
---

# Read-Only Diff Review Workflow (`/review`)

Review only the currently changed files in the repository without modifying code or Git state.

## Rules

- Use **read-only** Git commands only (`git status --short`, `git diff`, `git diff --cached`).
- Review **changed files only**; do not expand into an unrelated codebase audit.
- Do **not** modify application code or suggest unnecessary refactoring.
- Cite exact file paths and line numbers for every finding.

## Steps

1. Run `git status --short`, `git diff`, and `git diff --cached` from the repository root.
2. If there are no tracked modifications, report that the tracked diff is clean and list any untracked files briefly.
3. For each changed file, inspect the diff and surrounding context (read-only) for:
   - Confirmed bugs or broken contracts.
   - Regression risks (state consistency, API validation, DB isolation, CI impact).
   - Maintainability or configuration issues.
4. Group findings by severity (**High**, **Medium**, **Low**) with `file:line` references and concise explanations, or explicitly state if no issues were found.
