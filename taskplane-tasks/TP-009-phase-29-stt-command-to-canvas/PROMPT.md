# Task: TP-009 - Phase 29 STT Command to Canvas

**Created:** 2026-05-19
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Work spans command routing, job/artifact lifecycle, frontend activity/canvas UI, and failure states. No infra changes allowed, but workflow/data integrity requires plan and code review.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 1, Security: 0, Reversibility: 2

## Mission

Complete Phase 29: STT Command to Canvas. Typed or transcript-derived commands like “draw architecture from this discussion” should create bounded canvas artifact jobs, show queued/processing/ready/failed states, surface failures honestly, and open completed AI-generated canvases as editable scenes.

## Dependencies

- **Task:** TP-008 Phase 28 Icons and Shape Libraries complete.
- **External:** No VPS/DNS/proxy/firewall/Caddy/Compose changes.

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `.planning/phases/29-stt-command-to-canvas/29-CONTEXT.md`
- `.planning/phases/29-stt-command-to-canvas/29-01-PLAN.md`
- `.planning/phases/28-icons-and-shape-libraries/28-VERIFICATION.md`
- `.planning/phases/26-ai-scene-objects/26-VERIFICATION.md`

## Environment

- **Workspace:** `apps/api` and `apps/web`.
- **Services required:** Local test/build tooling. Do not require live external AI provider; degraded/test stub path acceptable if honest.

## File Scope

- `apps/api/core/**/*command*`
- `apps/api/core/**/*job*`
- `apps/api/core/**/*artifact*`
- `apps/api/core/**/*canvas*`
- `apps/api/core/tests/**/*`
- `apps/web/src/**/*Command*`
- `apps/web/src/**/*Artifact*`
- `apps/web/src/**/*canvas*`
- `apps/web/src/**/*.test.*`
- `.planning/phases/29-stt-command-to-canvas/*`
- `.planning/phases/29-stt-command-to-canvas/artifacts/*`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `taskplane-tasks/TP-009-phase-29-stt-command-to-canvas/*`

## Steps

### Step 0: Preflight
- [ ] Required docs/task files exist.
- [ ] Existing command router/job/artifact/outbox/canvas flow understood.
- [ ] Prior canvas generation/conversion behavior understood.

### Step 1: Design command-to-canvas job flow

**Plan-review checkpoint**

- [ ] Locate typed command and transcript-derived command flows.
- [ ] Define canvas/diagram intent detection and false-positive boundaries.
- [ ] Define canvas artifact job lifecycle and degraded/provider behavior.
- [ ] Record risks/approach in `STATUS.md`.
- [ ] Run targeted baseline tests before changes.

### Step 2: Implement routing and job creation
- [ ] Typed commands can create canvas artifact jobs.
- [ ] Transcript-derived commands route to canvas jobs where supported.
- [ ] Job uses bounded meeting context.
- [ ] Provider/degraded failures are recoverable and stored honestly.

### Step 3: Implement UI states and open completed canvas
- [ ] Frontend shows queued/processing/ready/failed states.
- [ ] Completed canvas artifact opens directly in Khanect Canvas.
- [ ] Failed canvas/artifact jobs surface in activity and canvas UI.
- [ ] Existing artifact/canvas flows remain intact.

### Step 4: Testing and QA
- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run backend check: `python manage.py check` from `apps/api`.
- [ ] Run targeted backend tests if backend code changed.
- [ ] QA validates typed command, transcript intent if feasible, state transitions, completed open, failed surfacing.
- [ ] Evidence saved under `.planning/phases/29-stt-command-to-canvas/artifacts/`.

### Step 5: Documentation and delivery

**Code review checkpoint**

- [ ] Create `.planning/phases/29-stt-command-to-canvas/29-VERIFICATION.md`.
- [ ] Update `.planning/REQUIREMENTS.md` only for verified requirements.
- [ ] Update `.planning/ROADMAP.md` only if Phase 29 verified.
- [ ] Update `.planning/STATE.md` current/next phase.
- [ ] `.DONE` only after all complete.

## Completion Criteria

- [ ] Canvas/diagram command intent detected.
- [ ] Canvas artifact job created from meeting context.
- [ ] Queued/processing/ready/failed states visible.
- [ ] Completed artifact opens editable canvas.
- [ ] Failed job surfaces honestly.
- [ ] Tests/build/checks pass or blocker explicit.
- [ ] Verification doc complete.

## Do NOT

- Do not make infra changes.
- Do not require live external provider.
- Do not implement Phase 30+ scope.
- Do not mark requirements complete unless verified.

---

## Amendments
