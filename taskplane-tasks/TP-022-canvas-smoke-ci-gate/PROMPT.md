# Task: TP-022 - Canvas Smoke CI Gate

**Created:** 2026-05-21
**Size:** S

## Review Level: 1 (Plan Only)

**Assessment:** Add or update CI scaffolding so the proven canvas smoke runs outside local Taskplane batches. Small blast radius, but CI design needs plan review to avoid brittle or slow workflows.
**Score:** 2/8 — Blast radius: 1, Pattern novelty: 1, Security: 0, Reversibility: 0

## Canonical Task Folder

```
taskplane-tasks/TP-022-canvas-smoke-ci-gate/
├── PROMPT.md   ← This file (immutable above --- divider)
├── STATUS.md   ← Execution state (worker updates this)
├── .reviews/   ← Reviewer output (created by the orchestrator runtime)
└── .DONE       ← Created when complete
```

## Mission

Create a lightweight CI gate for the web canvas regression suite. The gate should install web dependencies, install Playwright Chromium when needed, run `npm run test`, run `npm run test:canvas:e2e`, and run `npm run build` so TP-020/TP-021 browser coverage stays enforced after future changes.

## Dependencies

- **Task:** TP-021 (Canvas Runtime Warning Cleanup complete, clean smoke artifact recorded)

## Context to Read First

> Only list docs the worker actually needs. Less is better.

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`
- `taskplane-tasks/TP-020-canvas-playwright-e2e-smoke/STATUS.md` — smoke command and Playwright install notes
- `taskplane-tasks/TP-021-canvas-runtime-warning-cleanup/STATUS.md` — clean smoke expectations

**Tier 3 (load only if needed):**
- `AGENTS.md` — project conventions if CI naming or repo policy is unclear

## Environment

- **Workspace:** repo root and `apps/web`
- **Services required:** None beyond CI-local Vite server spawned by `npm run test:canvas:e2e`

## File Scope

- `.github/workflows/*`
- `apps/web/package.json`
- `apps/web/package-lock.json`
- `taskplane-tasks/TP-022-canvas-smoke-ci-gate/*`

## Steps

### Step 0: Preflight

- [ ] Required files and paths exist
- [ ] TP-021 `.DONE` exists
- [ ] Existing CI/workflow files inspected, if any

### Step 1: Design CI gate

- [ ] Detect package manager and lockfile strategy for `apps/web`
- [ ] Decide whether to create new workflow or extend existing workflow
- [ ] Include Playwright Chromium install without committing browser binaries
- [ ] Plan cache/install strategy that is simple and deterministic
- [ ] Run targeted validation: inspect generated YAML syntax locally if tooling exists

**Artifacts:**
- `.github/workflows/*` (new or modified)

### Step 2: Implement workflow

- [ ] Add CI workflow for web tests/build/canvas smoke on pull request and push
- [ ] Install dependencies from the correct app directory using lockfile-safe command where possible
- [ ] Install Playwright Chromium before canvas smoke
- [ ] Run `npm run test`, `npm run test:canvas:e2e`, and `npm run build`
- [ ] Avoid secrets, credentials, deploy steps, or remote pushes

**Artifacts:**
- `.github/workflows/*` (new or modified)
- `apps/web/package.json` (modified only if a script convenience is truly needed)
- `apps/web/package-lock.json` (modified only if package changes are necessary)

### Step 3: Testing & Verification

> ZERO test failures allowed. This step runs the FULL local quality gate.

- [ ] Run FULL web test suite: `cd apps/web && npm run test`
- [ ] Run canvas browser smoke: `cd apps/web && npm run test:canvas:e2e`
- [ ] Build passes: `cd apps/web && npm run build`
- [ ] Validate workflow file is committed and references correct paths/commands

### Step 4: Documentation & Delivery

- [ ] Discoveries logged in `STATUS.md`
- [ ] Final workflow trigger and command sequence documented
- [ ] Any CI caveats recorded in `taskplane-tasks/CONTEXT.md` only if future work remains

## Documentation Requirements

**Must Update:**
- `taskplane-tasks/TP-022-canvas-smoke-ci-gate/STATUS.md` — discoveries, verification outputs, final CI command sequence

**Check If Affected:**
- `taskplane-tasks/CONTEXT.md` — add future work only if new CI debt is discovered

## Completion Criteria

- [ ] CI workflow exists for web canvas smoke gate
- [ ] Workflow runs web unit tests, canvas Playwright smoke, and web build
- [ ] Playwright browser install is handled by CI command, not committed binaries
- [ ] Local verification commands pass
- [ ] No secrets, deploy actions, or remote pushes introduced

## Git Commit Convention

Commits happen at **step boundaries** (not after every checkbox). All commits for this task MUST include the task ID for traceability:

- **Step completion:** `ci(TP-022): complete Step N — description`
- **Bug fixes:** `fix(TP-022): description`
- **Tests:** `test(TP-022): description`
- **Hydration:** `hydrate: TP-022 expand Step N checkboxes`

## Do NOT

- Add deployment/release behavior
- Add secrets or credentials
- Commit Playwright browser binaries
- Skip local verification
- Modify unrelated app code

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution.
     Format:
     ### Amendment N — YYYY-MM-DD HH:MM
     **Issue:** [what was wrong]
     **Resolution:** [what was changed] -->
