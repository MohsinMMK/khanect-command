# Task: TP-003 - Canvas Shell Browser QA

**Created:** 2026-05-18
**Size:** S

## Review Level: 1 (Plan Only)

**Assessment:** Browser QA may uncover frontend runtime defects, but scope is limited to existing Phase 22 canvas shell behavior and verification docs. Code changes should be minimal and only fix confirmed defects.
**Score:** 3/8 — Blast radius: 1, Pattern novelty: 0, Security: 0, Reversibility: 2

## Canonical Task Folder

```text
taskplane-tasks/TP-003-canvas-shell-browser-qa/
├── PROMPT.md
├── STATUS.md
├── .reviews/
└── .DONE
```

## Mission

Close Phase 22 pending human/browser verification for the Khanect Canvas shell. `22-VERIFICATION.md` already verifies automated must-haves, but still requires real browser confirmation that a user can open canvas from a meeting, draw/select/pan/zoom without runtime errors, and that Khanect-branded chrome dominates the visible UI. Run safe local browser QA, fix only confirmed defects, and update the verification report honestly.

## Dependencies

- **External:** Local runtime or safe browser-accessible environment with web app/API available.
- **External:** Test user/session can authenticate and open a meeting.
- **External:** Do not mutate VPS/DNS/firewall/Caddy/volumes without explicit user approval.

## Context to Read First

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `.planning/phases/22-canvas-shell/22-VERIFICATION.md` — source report and exact pending browser checks.
- `.planning/phases/22-canvas-shell/22-01-PLAN.md` — original canvas shell requirements.
- `.planning/phases/22-canvas-shell/22-CONTEXT.md` — phase context and scope.
- `docs/product/PRD.md` — product/UX truth if behavior changes.

## Environment

- **Workspace:** `D:/Khanect Command`
- **Services required:** Web app, API, browser. DB/Redis only if app runtime requires meeting data.

## File Scope

- `.planning/phases/22-canvas-shell/22-VERIFICATION.md`
- `taskplane-tasks/TP-003-canvas-shell-browser-qa/STATUS.md`
- `apps/web/src/canvas/*` (only if browser QA reveals real canvas shell defect)
- `apps/web/src/components/MeetingDashboard.tsx` (only if meeting entry point defect found)
- `apps/web/src/main.tsx` (only if route/context wiring defect found)
- `apps/web/vite.config.ts` (only if local safe runtime needs non-product dev-server support)

## Steps

> **Hydration:** STATUS.md tracks outcomes, not individual code changes. Expand only when runtime discoveries warrant it.

### Step 0: Preflight

- [ ] Required files and paths exist
- [ ] Current git status recorded before changes
- [ ] Runtime plan selected: local stack, existing dev server, or documented blocker

### Step 1: Run browser canvas edit check from meeting

- [ ] Authenticate in browser against safe runtime
- [ ] Open a meeting, click `Open Khanect Canvas`, confirm meeting title/status visible in canvas shell
- [ ] Draw, select, pan, and zoom in real browser canvas
- [ ] Check console/runtime errors and record result
- [ ] If product defect appears, fix minimal frontend issue and rerun check

**Artifacts:**
- `.planning/phases/22-canvas-shell/22-VERIFICATION.md` (modified)
- `apps/web/src/canvas/*` (modified only if needed)
- `apps/web/src/components/MeetingDashboard.tsx` (modified only if needed)
- `apps/web/src/main.tsx` (modified only if needed)

### Step 2: Run visual identity check

- [ ] Review full canvas shell in browser
- [ ] Confirm Khanect chrome dominates user-facing UI: title/header, controls, inspector/status, and no generic embedded-tool product identity dominates
- [ ] Capture concise evidence, screenshots if useful
- [ ] If visual identity defect appears, fix minimal frontend issue and rerun visual check

**Artifacts:**
- `.planning/phases/22-canvas-shell/22-VERIFICATION.md` (modified)
- `apps/web/src/canvas/*` (modified only if needed)

### Step 3: Testing & Verification

> ZERO new regressions allowed. Existing env blockers must be quoted exactly.

- [ ] Run focused tests: `cd apps/web && npm run test -- main.test.tsx MeetingDashboard.test.tsx KhanectCanvasWorkspace.test.tsx`
- [ ] Run full web test suite: `cd apps/web && npm run test`
- [ ] Run web build: `cd apps/web && npm run build`
- [ ] Fix all product regressions; document unresolved environment-only blockers honestly

### Step 4: Documentation & Delivery

- [ ] Update `.planning/phases/22-canvas-shell/22-VERIFICATION.md` frontmatter/status and Human Verification Required section with final browser QA results
- [ ] If browser checks pass, mark `status: passed` and update score accordingly
- [ ] If blockers remain, clearly distinguish product gap vs environment blocker
- [ ] Discoveries logged in STATUS.md

## Documentation Requirements

**Must Update:**
- `.planning/phases/22-canvas-shell/22-VERIFICATION.md` — add browser edit/visual QA evidence or exact blockers.

**Check If Affected:**
- `docs/product/PRD.md` — update only if product behavior/requirement changed.

## Completion Criteria

- [ ] Browser canvas edit check result recorded
- [ ] Visual identity check result recorded
- [ ] Verification report updated with honest final state
- [ ] Tests/build pass or exact env blocker recorded
- [ ] No product regressions remain

## Git Commit Convention

Commits happen at **step boundaries**. Use task ID prefix:
- **Step completion:** `feat(TP-003): complete Step N — description`
- **Bug fixes:** `fix(TP-003): description`
- **Tests:** `test(TP-003): description`
- **Hydration:** `hydrate: TP-003 expand Step N checkboxes`

## Do NOT

- Do not claim browser verification passed without actually running it.
- Do not start/stop/recreate VPS containers, change DNS/firewall/Caddy, prune Docker, remove volumes, or mutate production infra without explicit user approval.
- Do not expand scope beyond Phase 22 canvas shell browser QA.
- Do not load docs not listed in Context to Read First.
- Do not skip tests unless environment blocker is documented with exact command and error.

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution.
     Format:
     ### Amendment N — YYYY-MM-DD HH:MM
     **Issue:** [what was wrong]
     **Resolution:** [what was changed] -->
