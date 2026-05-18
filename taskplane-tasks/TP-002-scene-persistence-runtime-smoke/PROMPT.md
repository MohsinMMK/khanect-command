# Task: TP-002 - Scene Persistence Runtime Smoke

**Created:** 2026-05-18
**Size:** S

## Review Level: 1 (Plan Only)

**Assessment:** Runtime verification touches existing backend/frontend paths and may require environment setup, but should not introduce broad new product behavior. Code changes should be minimal and only address verified smoke-test failures.
**Score:** 3/8 — Blast radius: 1, Pattern novelty: 0, Security: 0, Reversibility: 2

## Canonical Task Folder

```text
taskplane-tasks/TP-002-scene-persistence-runtime-smoke/
├── PROMPT.md
├── STATUS.md
├── .reviews/
└── .DONE
```

## Mission

Close Phase 23 remaining human/env verification by running real runtime smoke checks for scene persistence and artifact attach/open. Phase 23 already passed implementation verification, but `23-VERIFICATION.md` records two env-dependent checks still needing live DB/browser confirmation. Prove saved canvas objects survive refresh and attached artifact canvas scenes open correctly, or record precise blockers without pretending success.

## Dependencies

- **External:** Local Docker/Compose stack or VPS beta stack available with PostgreSQL hostname resolving for API runtime.
- **External:** Safe environment only. Do not mutate VPS/DNS/firewall/Caddy/volumes without explicit user approval.

## Context to Read First

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `.planning/phases/23-scene-persistence/23-VERIFICATION.md` — source verification report and exact smoke checks.
- `.planning/phases/23-scene-persistence/23-01-PLAN.md` — original Phase 23 requirements.
- `docs/product/PRD.md` — product truth and UX constraints.
- `docs/architecture/reliability-hardening-plan.md` — reliability/event honesty constraints.

## Environment

- **Workspace:** `D:/Khanect Command`
- **Services required:** API, web app, PostgreSQL, Redis; browser for product smoke if local or public beta reachable.

## File Scope

- `.planning/phases/23-scene-persistence/23-VERIFICATION.md`
- `taskplane-tasks/TP-002-scene-persistence-runtime-smoke/STATUS.md`
- `apps/api/core/tests/test_canvas_scenes.py` (only if test failure reveals real defect)
- `apps/api/core/models.py` (only if runtime defect proves schema issue)
- `apps/api/core/serializers.py` (only if runtime defect proves serializer issue)
- `apps/api/core/views.py` (only if runtime defect proves API issue)
- `apps/web/src/canvas/*` (only if runtime defect proves canvas persistence issue)
- `apps/web/src/components/ArtifactPanel.tsx` (only if runtime defect proves artifact UI issue)
- `apps/web/src/components/MeetingDashboard.tsx` (only if runtime defect proves attach/open flow issue)
- `apps/web/src/main.tsx` (only if runtime defect proves open routing issue)

## Steps

> **Hydration:** STATUS.md tracks outcomes, not individual code changes. Expand only if runtime discoveries warrant it.

### Step 0: Preflight

- [ ] Required files and paths exist
- [ ] Dependencies satisfied or blocker documented
- [ ] Current git status recorded before changes

### Step 1: Reproduce env-backed backend checks

- [ ] Run Django check with project venv and record result
- [ ] Run canvas-scene backend tests against environment where database host resolves, or document exact DB blocker
- [ ] If backend tests fail due to product defect, fix minimal backend issue and rerun targeted tests
- [ ] Do not mask env-only failures as product success

**Artifacts:**
- `.planning/phases/23-scene-persistence/23-VERIFICATION.md` (modified)
- `apps/api/core/tests/test_canvas_scenes.py` (modified only if needed)
- `apps/api/core/views.py` (modified only if needed)

### Step 2: Run browser smoke for refresh persistence

- [ ] Open running app in browser with real API/DB backing it
- [ ] Create or choose meeting canvas, draw object, wait for `Scene saved`, refresh, confirm object remains
- [ ] Capture concise evidence in verification report: URL/environment, result, blocker or pass
- [ ] If persistence fails due to product defect, fix minimal frontend/backend issue and rerun smoke

**Artifacts:**
- `.planning/phases/23-scene-persistence/23-VERIFICATION.md` (modified)
- `apps/web/src/canvas/*` (modified only if needed)
- `apps/api/core/views.py` (modified only if needed)

### Step 3: Run browser smoke for artifact attach/open

- [ ] In running app, create or choose artifact for same meeting
- [ ] Click `Attach current canvas scene`, wait for snapshot refresh, then click `Open attached canvas scene`
- [ ] Confirm canvas opens for same meeting and attached-scene action appears honestly
- [ ] If attach/open fails due to product defect, fix minimal UI/API issue and rerun smoke

**Artifacts:**
- `.planning/phases/23-scene-persistence/23-VERIFICATION.md` (modified)
- `apps/web/src/components/ArtifactPanel.tsx` (modified only if needed)
- `apps/web/src/components/MeetingDashboard.tsx` (modified only if needed)
- `apps/web/src/main.tsx` (modified only if needed)

### Step 4: Testing & Verification

> ZERO new regressions allowed. Existing env blockers must be quoted exactly.

- [ ] Run frontend targeted tests: `cd apps/web && npm run test -- KhanectCanvasWorkspace.test.tsx ArtifactPanel.test.tsx MeetingDashboard.test.tsx`
- [ ] Run full frontend tests: `cd apps/web && npm run test`
- [ ] Run frontend build: `cd apps/web && npm run build`
- [ ] Run backend check: `cd apps/api && .venv/Scripts/python.exe manage.py check`
- [ ] Run backend canvas tests when DB environment is available: `cd apps/api && .venv/Scripts/python.exe manage.py test core.tests.test_canvas_scenes`
- [ ] Fix all product regressions; document unresolved environment-only blockers honestly

### Step 5: Documentation & Delivery

- [ ] Update `.planning/phases/23-scene-persistence/23-VERIFICATION.md` Human Verification Required and Behavioral Spot-Checks with final runtime results
- [ ] If no blockers remain, mark runtime smoke complete and keep `status: passed`
- [ ] If blockers remain, clearly distinguish product gap vs environment blocker
- [ ] Discoveries logged in STATUS.md

## Documentation Requirements

**Must Update:**
- `.planning/phases/23-scene-persistence/23-VERIFICATION.md` — add runtime smoke evidence or exact blockers.

**Check If Affected:**
- `docs/product/PRD.md` — update only if product behavior/requirement changed.
- `docs/architecture/reliability-hardening-plan.md` — update only if persistence/retry/event honesty assumptions changed.

## Completion Criteria

- [ ] Backend env-backed test result or exact blocker recorded
- [ ] Browser refresh-persistence smoke result recorded
- [ ] Browser artifact attach/open smoke result recorded
- [ ] No product regressions remain
- [ ] Verification report updated with honest final state

## Git Commit Convention

Commits happen at **step boundaries**. Use task ID prefix:
- **Step completion:** `feat(TP-002): complete Step N — description`
- **Bug fixes:** `fix(TP-002): description`
- **Tests:** `test(TP-002): description`
- **Hydration:** `hydrate: TP-002 expand Step N checkboxes`

## Do NOT

- Do not claim human/browser verification passed without actually running it.
- Do not start/stop/recreate VPS containers, change DNS/firewall/Caddy, prune Docker, remove volumes, or mutate production infra without explicit user approval.
- Do not expand scope beyond Phase 23 scene persistence runtime smoke.
- Do not load docs not listed in Context to Read First.
- Do not skip tests unless environment blocker is documented with exact command and error.

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution.
     Format:
     ### Amendment N — YYYY-MM-DD HH:MM
     **Issue:** [what was wrong]
     **Resolution:** [what was changed] -->
