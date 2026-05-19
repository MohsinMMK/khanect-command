# Task: TP-012 - Phase 32 Review Widgets

**Created:** 2026-05-20
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Work touches canvas object metadata, inspector UI, scene operations, and user review workflows. Deterministic/local implementation limits risk, but persistence and metadata preservation need review.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 1, Security: 0, Reversibility: 2

## Mission

Complete Phase 32: Review Widgets. Canvas should support comments/annotations, sticky notes, deterministic sticky clustering, voting/prioritization, and persistent section widgets for meeting review workflows.

## Dependencies

- **Task:** TP-011 Phase 31 Smart Layout and Connectors complete.
- **External:** No VPS/DNS/proxy/firewall/Caddy/Compose changes.

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `.planning/phases/32-review-widgets/32-CONTEXT.md`
- `.planning/phases/32-review-widgets/32-01-PLAN.md`
- `.planning/phases/31-smart-layout-and-connectors/31-VERIFICATION.md`
- `.planning/phases/30-transcript-evidence-links/30-VERIFICATION.md`

## Environment

- **Workspace:** primarily `apps/web`; backend only if persistence/API changes are needed.
- **Services required:** Local test/build tooling. No live external provider required.

## File Scope

- `apps/web/src/canvas/**/*`
- `apps/web/src/components/**/*Canvas*`
- `apps/web/src/**/*.test.*`
- `apps/api/core/**/*canvas*` only if backend schema/API changes required
- `apps/api/core/tests/**/*` only if backend code changes
- `.planning/phases/32-review-widgets/*`
- `.planning/phases/32-review-widgets/artifacts/*`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `taskplane-tasks/TP-012-phase-32-review-widgets/*`

## Steps

### Step 0: Preflight
- [ ] Required docs/task files exist.
- [ ] Current inspector, selection, scene metadata, template, and layout/tidy behavior understood.
- [ ] Excalidraw sticky/text/shape primitives understood.

### Step 1: Design review widgets and metadata

**Plan-review checkpoint**

- [ ] Define review metadata schema for comments, annotations, votes/priority, sticky categories, and section widgets.
- [ ] Define UI controls for sticky notes, section widgets, selected-object comments/annotations, and votes/priority.
- [ ] Define deterministic sticky clustering rules for decisions, risks, actions, themes, and open questions.
- [ ] Define preservation rules through save/load, layout/tidy, templates, and evidence workflows.
- [ ] Record risks/approach in `STATUS.md`.
- [ ] Run targeted baseline tests before changes.

### Step 2: Implement comments, annotations, stickies, and votes
- [ ] User can add comments to selected canvas objects.
- [ ] User can add annotations to selected canvas objects.
- [ ] User can add sticky notes.
- [ ] User can vote or prioritize objects/stickies.
- [ ] Review metadata persists in scene JSON and survives existing operations.

### Step 3: Implement clustering and section widgets
- [ ] Deterministic/local sticky clustering groups stickies into decisions, risks, actions, themes, and open questions.
- [ ] Section widgets exist for Agenda, Decisions, Risks, Action Items, Open Questions, and Parking Lot.
- [ ] Section widgets persist and remain editable.
- [ ] Existing layout/tidy/connectors/templates preserve review metadata.

### Step 4: Testing and QA
- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run backend check: `python manage.py check` from `apps/api`.
- [ ] Run targeted backend tests if backend code changed.
- [ ] QA validates comments, annotations, stickies, clustering, votes/priority, section widgets, persistence, and regressions.
- [ ] Evidence saved under `.planning/phases/32-review-widgets/artifacts/`.

### Step 5: Documentation and delivery

**Code review checkpoint**

- [ ] Create `.planning/phases/32-review-widgets/32-VERIFICATION.md`.
- [ ] Update `.planning/REQUIREMENTS.md` only for verified requirements.
- [ ] Update `.planning/ROADMAP.md` only if Phase 32 verified.
- [ ] Update `.planning/STATE.md` current/next phase.
- [ ] `.DONE` only after all complete.

## Completion Criteria

- [ ] Comments/annotations work on selected objects.
- [ ] Sticky notes can be added and clustered.
- [ ] Votes/priority work on objects/stickies.
- [ ] Section widgets persist for required categories.
- [ ] Review metadata preserved through save/load/layout/tidy.
- [ ] Tests/build/checks pass or blocker explicit.
- [ ] Verification doc complete.

## Do NOT

- Do not make infra changes.
- Do not require live external provider.
- Do not implement Phase 33 export scope.
- Do not mark requirements complete unless verified.
- Do not delete user content during review operations.

---

## Amendments
