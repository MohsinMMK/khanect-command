# Task: TP-010 - Phase 30 Transcript Evidence Links

**Created:** 2026-05-19
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Work touches canvas scene schema, generated artifact context, selected-object UI, and regeneration flow. Bounded/local behavior keeps risk moderate, but data shape and UI behavior need review.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 1, Security: 0, Reversibility: 2

## Mission

Complete Phase 30: Transcript Evidence Links. AI-created canvas objects should link to source meeting context, selected objects should show evidence/source refs, linked context should drive selected object/region regeneration, and missing evidence must be visible.

## Dependencies

- **Task:** TP-009 Phase 29 STT Command to Canvas complete.
- **External:** No VPS/DNS/proxy/firewall/Caddy/Compose changes.

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `.planning/phases/30-transcript-evidence-links/30-CONTEXT.md`
- `.planning/phases/30-transcript-evidence-links/30-01-PLAN.md`
- `.planning/phases/29-stt-command-to-canvas/29-VERIFICATION.md`
- `.planning/phases/28-icons-and-shape-libraries/28-VERIFICATION.md`

## Environment

- **Workspace:** `apps/api` and `apps/web`.
- **Services required:** Local test/build tooling. No live external AI provider required.

## File Scope

- `apps/api/core/**/*canvas*`
- `apps/api/core/**/*artifact*`
- `apps/api/core/**/*command*`
- `apps/api/core/**/*job*`
- `apps/api/core/**/*meeting*`
- `apps/api/core/tests/**/*`
- `apps/web/src/canvas/**/*`
- `apps/web/src/components/**/*Artifact*`
- `apps/web/src/components/**/*Meeting*`
- `apps/web/src/components/**/*Transcript*`
- `apps/web/src/**/*.test.*`
- `.planning/phases/30-transcript-evidence-links/*`
- `.planning/phases/30-transcript-evidence-links/artifacts/*`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `taskplane-tasks/TP-010-phase-30-transcript-evidence-links/*`

## Steps

### Step 0: Preflight
- [ ] Required docs/task files exist.
- [ ] Current canvas scene object schema and selection state understood.
- [ ] Phase 29 canvas artifact generation and bounded context flow understood.
- [ ] Current transcript/meeting context UI affordances understood.

### Step 1: Design evidence/ref + regeneration flow

**Plan-review checkpoint**

- [ ] Define evidence ref schema for scene objects and scene metadata.
- [ ] Define generated-object evidence attachment path from Phase 29 bounded context.
- [ ] Define selected-object evidence UI and missing-evidence warning behavior.
- [ ] Define evidence jump/highlight behavior using existing UI patterns.
- [ ] Define bounded deterministic selected object/region regeneration flow.
- [ ] Record risks/approach in `STATUS.md`.
- [ ] Run targeted baseline tests before changes.

### Step 2: Implement evidence refs and selected-object UI
- [ ] Generated AI/canvas artifact objects store evidence refs where source context exists.
- [ ] Scene serialization/persistence preserves evidence refs.
- [ ] Selecting an object shows evidence/source refs in canvas side panel.
- [ ] Evidence links jump/highlight source where supported.
- [ ] Generated objects lacking evidence show visible warning.

### Step 3: Implement bounded regeneration using linked context
- [ ] Selected object/region regeneration uses linked evidence/context.
- [ ] Regeneration keeps safe canvas schema and existing editable behavior.
- [ ] Missing/invalid context degrades honestly with visible error/warning.
- [ ] Existing Phase 29 canvas artifact flow remains intact.

### Step 4: Testing and QA
- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run backend check: `python manage.py check` from `apps/api`.
- [ ] Run targeted backend tests if backend code changed.
- [ ] QA validates evidence refs, selected panel, missing-evidence warning, evidence navigation, regeneration, and existing canvas artifact flow.
- [ ] Evidence saved under `.planning/phases/30-transcript-evidence-links/artifacts/`.

### Step 5: Documentation and delivery

**Code review checkpoint**

- [ ] Create `.planning/phases/30-transcript-evidence-links/30-VERIFICATION.md`.
- [ ] Update `.planning/REQUIREMENTS.md` only for verified requirements.
- [ ] Update `.planning/ROADMAP.md` only if Phase 30 verified.
- [ ] Update `.planning/STATE.md` current/next phase.
- [ ] `.DONE` only after all complete.

## Completion Criteria

- [ ] Evidence refs persist on generated AI/canvas objects.
- [ ] Selecting object shows evidence/source refs.
- [ ] Evidence link can jump/highlight source where supported.
- [ ] Selected object/region regeneration uses linked context.
- [ ] Missing evidence warning visible.
- [ ] Tests/build/checks pass or blocker explicit.
- [ ] Verification doc complete.

## Do NOT

- Do not make infra changes.
- Do not require live external provider.
- Do not implement Phase 31+ scope.
- Do not mark requirements complete unless verified.

---

## Amendments
