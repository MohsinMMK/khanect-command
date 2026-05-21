# Task: TP-021 - Canvas Runtime Warning Cleanup

**Created:** 2026-05-21
**Size:** S

## Review Level: 1 (Plan Only)

**Assessment:** Focused frontend cleanup based on TP-020 browser smoke evidence. Small blast radius, but requires confirming component composition/ref behavior without regressing canvas smoke.
**Score:** 2/8 — Blast radius: 1, Pattern novelty: 1, Security: 0, Reversibility: 0

## Canonical Task Folder

```
taskplane-tasks/TP-021-canvas-runtime-warning-cleanup/
├── PROMPT.md   ← This file (immutable above --- divider)
├── STATUS.md   ← Execution state (worker updates this)
├── .reviews/   ← Reviewer output (created by the orchestrator runtime)
└── .DONE       ← Created when complete
```

## Mission

Remove the non-blocking React runtime ref warning captured during TP-020 canvas Playwright smoke, then prove the canvas route remains clean and usable. Goal: browser smoke should pass without `CollapsibleTrigger`/`Button` ref warnings, maximum update depth errors, or page errors.

## Dependencies

- **Task:** TP-020 (Canvas Playwright E2E Smoke complete, with warning evidence recorded)

## Context to Read First

> Only list docs the worker actually needs. Less is better.

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`
- `taskplane-tasks/TP-020-canvas-playwright-e2e-smoke/STATUS.md` — source warning evidence and verification commands

**Tier 3 (load only if needed):**
- `AGENTS.md` — project rules if deployment or broad architecture questions arise

## Environment

- **Workspace:** `apps/web`
- **Services required:** Local Vite dev server spawned by `npm run test:canvas:e2e`

## File Scope

- `apps/web/src/components/ui/button.tsx`
- `apps/web/src/components/ui/collapsible.tsx`
- `apps/web/src/components/**/*.tsx`
- `apps/web/src/canvas/**/*.tsx`
- `apps/web/e2e/canvas-smoke.mjs`
- `taskplane-tasks/TP-021-canvas-runtime-warning-cleanup/*`

## Steps

### Step 0: Preflight

- [ ] Required files and paths exist
- [ ] TP-020 `.DONE` exists and warning evidence reviewed
- [ ] Current warning reproduced or existing TP-020 console artifact used as baseline

### Step 1: Isolate ref warning source

- [ ] Identify exact component composition that triggers `CollapsibleTrigger`/`Button` ref warning
- [ ] Confirm whether issue is missing `forwardRef`, invalid `asChild` child, or wrapper prop/ref mismatch
- [ ] Plan minimal fix without changing visible canvas behavior
- [ ] Run targeted tests: `cd apps/web && npm run test -- src/canvas`

**Artifacts:**
- `apps/web/src/components/ui/button.tsx` (modified if needed)
- `apps/web/src/components/ui/collapsible.tsx` (modified if needed)
- affected `apps/web/src/**/*.tsx` usage files (modified if needed)

### Step 2: Apply minimal fix

- [ ] Implement ref-safe component or usage change
- [ ] Preserve accessible names, keyboard behavior, and button semantics
- [ ] Avoid broad UI rewrites or shadcn preset churn
- [ ] Run targeted tests: `cd apps/web && npm run test -- src/canvas`

**Artifacts:**
- same as Step 1

### Step 3: Testing & Verification

> ZERO test failures allowed. This step runs the FULL test suite as a quality gate.

- [ ] Run FULL web test suite: `cd apps/web && npm run test`
- [ ] Run canvas browser smoke: `cd apps/web && npm run test:canvas:e2e`
- [ ] Confirm smoke console artifact has no React ref warning, no maximum update depth error, and no page errors
- [ ] Build passes: `cd apps/web && npm run build`

### Step 4: Documentation & Delivery

- [ ] Discoveries logged in `STATUS.md`
- [ ] TP-020 warning gap referenced as resolved
- [ ] Launch/verification commands documented in final status

## Documentation Requirements

**Must Update:**
- `taskplane-tasks/TP-021-canvas-runtime-warning-cleanup/STATUS.md` — discoveries, verification outputs, and final status

**Check If Affected:**
- `taskplane-tasks/CONTEXT.md` — add future work only if new debt is discovered

## Completion Criteria

- [ ] React ref warning removed or explicitly proven unrelated to canvas route and documented
- [ ] Canvas browser smoke passes
- [ ] Full web tests pass
- [ ] Web build passes
- [ ] No new console/page errors introduced

## Git Commit Convention

Commits happen at **step boundaries** (not after every checkbox). All commits for this task MUST include the task ID for traceability:

- **Step completion:** `fix(TP-021): complete Step N — description`
- **Bug fixes:** `fix(TP-021): description`
- **Tests:** `test(TP-021): description`
- **Hydration:** `hydrate: TP-021 expand Step N checkboxes`

## Do NOT

- Expand into unrelated canvas UX changes
- Reapply shadcn preset
- Silence warnings without fixing root cause
- Skip browser smoke
- Commit browser binaries or secrets

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution.
     Format:
     ### Amendment N — YYYY-MM-DD HH:MM
     **Issue:** [what was wrong]
     **Resolution:** [what was changed] -->
