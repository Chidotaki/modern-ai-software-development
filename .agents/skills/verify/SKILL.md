---
name: verify
description: >-
  Run NexoFlow's full local verification suite (npm test, npm run typecheck,
  and npm run build) in lab03-nexoflow and report actual results without
  modifying code or Git state.
---

# NexoFlow Verification Workflow (`/verify`)

Run the NexoFlow verification suite in `lab03-nexoflow` and report actual results.

## Rules

- Do **not** automatically modify application code or test files.
- Do **not** perform any Git write operations.
- Report exact observed outputs, counts, and exit status; never fabricate results.

## Steps

1. From `lab03-nexoflow`, run each verification command sequentially:
   - `npm test`
   - `npm run typecheck`
   - `npm run build`
2. Record whether each command passed or failed, along with key metrics (test count, error count, build status).
3. If any command fails, clearly identify the failed command and summarize the exact error message/location without auto-editing files.
4. Present a concise summary table of all three checks and overall pass/fail status.
