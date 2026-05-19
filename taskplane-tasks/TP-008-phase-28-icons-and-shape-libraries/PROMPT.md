# Task: TP-008 - Phase 28 Icons and Shape Libraries

**Created:** 2026-05-19
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Work touches canvas UI, AI scene schema/conversion, persistence/export behavior. Safe fallback and regression coverage require plan and code review.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 1, Security: 0, Reversibility: 2

## Mission

Complete Phase 28: Icons and Shape Libraries. Add a bounded Khanect technical library, let users insert/search library icons/shapes, let AI scene JSON request icons by semantic name with safe fallback, and verify inserted library items persist/export while preserving manual/Mermaid/AI/image behavior.

## Dependencies

- **Task:** TP-007 Phase 27 Images in Canvas complete.
- **External:** No VPS/DNS/proxy/firewall/Caddy/Compose changes.

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `.planning/phases/28-icons-and-shape-libraries/28-CONTEXT.md`
- `.planning/phases/28-icons-and-shape-libraries/28-01-PLAN.md`
- `.planning/phases/27-images-in-canvas/27-VERIFICATION.md`
- `.planning/phases/26-ai-scene-objects/26-VERIFICATION.md`

## Environment

- **Workspace:** `apps/web` primarily; `apps/api` check only unless backend touched.
- **Services required:** Local web test/build tooling.

## File Scope

- `apps/web/src/**/*canvas*`
- `apps/web/src/**/*Canvas*`
- `apps/web/src/**/*.test.*`
- `.planning/phases/28-icons-and-shape-libraries/*`
- `.planning/phases/28-icons-and-shape-libraries/artifacts/*`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `taskplane-tasks/TP-008-phase-28-icons-and-shape-libraries/*`

## Steps

### Step 0: Preflight
- [ ] Required docs/task files exist.
- [ ] Prior Phase 24-27 canvas architecture understood.
- [ ] Current AI scene/icon/image insertion patterns located.

### Step 1: Design library catalog and insertion model

**Plan-review checkpoint**

- [ ] Define bounded library catalog and semantic names.
- [ ] Decide representation for icons/shapes in canvas scene.
- [ ] Decide AI semantic icon request/fallback behavior.
- [ ] Record risks/approach in `STATUS.md`.
- [ ] Run targeted existing canvas tests before changes.

### Step 2: Implement user library UI
- [ ] Add searchable/browsable Khanect technical library UI.
- [ ] Add insertion path for icons/shapes.
- [ ] Include required symbols: users, client, API, database, queue, cache, worker, AI model, search, storage, server/cloud.
- [ ] Show honest empty/missing/error states.

### Step 3: Implement AI semantic icon support and persistence/export
- [ ] Extend AI scene schema/converter for semantic library icon requests.
- [ ] Known icon requests render editable library items.
- [ ] Missing icon requests fall back safely.
- [ ] Inserted library items persist/reload/export.
- [ ] Manual/Mermaid/AI/image data remains preserved.

### Step 4: Testing and QA
- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run backend check: `python manage.py check` from `apps/api`.
- [ ] QA validates UI insert/search, AI known icon, AI missing fallback, persistence/export.
- [ ] Evidence saved under `.planning/phases/28-icons-and-shape-libraries/artifacts/`.

### Step 5: Documentation and delivery

**Code review checkpoint**

- [ ] Create `.planning/phases/28-icons-and-shape-libraries/28-VERIFICATION.md`.
- [ ] Update `.planning/REQUIREMENTS.md` only for verified requirements.
- [ ] Update `.planning/ROADMAP.md` only if Phase 28 verified.
- [ ] Update `.planning/STATE.md` current/next phase.
- [ ] `.DONE` only after all complete.

## Completion Criteria

- [ ] User library insert/search works.
- [ ] Required icons/shapes exist.
- [ ] AI semantic icon request works with fallback.
- [ ] Library objects persist/export.
- [ ] Tests/build/checks pass or blocker explicit.
- [ ] Verification doc complete.

## Do NOT

- Do not implement STT routing, evidence links, smart layout, or full exports.
- Do not make infra changes.
- Do not mark requirements complete unless verified.

---

## Amendments
