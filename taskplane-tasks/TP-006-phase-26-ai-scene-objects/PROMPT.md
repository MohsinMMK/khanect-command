# Task: TP-006 - Phase 26 AI Scene Objects

**Created:** 2026-05-19
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Work touches canvas schema/conversion and may touch persistence validation. Data integrity and invalid JSON handling require plan and code review.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 1, Security: 0, Reversibility: 2

## Mission

Complete Phase 26: AI Scene Objects. Define and validate structured AI canvas scene JSON, render valid AI objects as editable canvas elements, fail safely on invalid AI JSON, and prove AI, Mermaid, and manual objects can coexist without corrupting saved scenes.

## Dependencies

- **Task:** TP-005 Phase 25 Mermaid in Canvas complete.
- **External:** No VPS/DNS/proxy/firewall/Caddy/Compose changes are allowed.

## Context to Read First

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `.planning/REQUIREMENTS.md` — MIXD-03/04/05 and ARTC-03.
- `.planning/ROADMAP.md` — Phase 26 success criteria.
- `.planning/STATE.md` — current milestone state.
- `.planning/phases/26-ai-scene-objects/26-CONTEXT.md` — Phase 26 constraints.
- `.planning/phases/26-ai-scene-objects/26-01-PLAN.md` — implementation plan.
- `.planning/phases/25-mermaid-in-canvas/25-VERIFICATION.md` — Mermaid coexistence context.
- `.planning/phases/24-core-drawing-tools/24-VERIFICATION.md` — manual editing regression context.

## Environment

- **Workspace:** `apps/web` primarily; `apps/api` if validation/persistence needs backend support.
- **Services required:** Local web test/build tooling.

## File Scope

- `apps/web/src/**/*canvas*`
- `apps/web/src/**/*Canvas*`
- `apps/web/src/**/*.test.*`
- `apps/api/core/**/*canvas*`
- `apps/api/core/**/*artifact*`
- `apps/api/core/tests/**/*canvas*`
- `.planning/phases/26-ai-scene-objects/*`
- `.planning/phases/26-ai-scene-objects/artifacts/*`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `taskplane-tasks/TP-006-phase-26-ai-scene-objects/*`

## Steps

### Step 0: Preflight

- [ ] Required docs and task files exist.
- [ ] Phase 24/25 verification and current canvas architecture understood.
- [ ] Current scene metadata/source conventions located.

### Step 1: Inspect and design AI scene schema

**Plan-review checkpoint**

- [ ] Identify current canvas element/source metadata patterns.
- [ ] Define bounded AI scene schema for basic shapes, text, lines/arrows, and metadata.
- [ ] Decide validation and conversion strategy.
- [ ] Record approach/risks in `STATUS.md`.
- [ ] Run targeted existing canvas tests before changes.

### Step 2: Implement AI scene validation and conversion

- [ ] Add schema/types for AI scene input and allowed elements.
- [ ] Validate AI scene JSON before rendering/persistence.
- [ ] Convert valid AI elements into editable canvas elements with stable Khanect metadata.
- [ ] Show honest recoverable errors for invalid AI scenes.

### Step 3: Coexistence and persistence safety

- [ ] Merge AI-generated objects with existing manual and Mermaid-generated scene data.
- [ ] Ensure invalid AI scenes do not mutate or corrupt saved scene.
- [ ] Preserve source type/text/status/error/version metadata.
- [ ] Add tests for AI + Mermaid + manual coexistence and reload payloads.

### Step 4: Testing and QA

- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run backend check: `python manage.py check` from `apps/api`.
- [ ] If backend canvas/artifact code changed, run targeted Django tests.
- [ ] QA validates valid AI render, invalid AI safe failure, and manual/Mermaid/AI coexistence after save/reload.
- [ ] Evidence saved under `.planning/phases/26-ai-scene-objects/artifacts/`.

### Step 5: Documentation and delivery

**Code review checkpoint**

- [ ] Create `.planning/phases/26-ai-scene-objects/26-VERIFICATION.md` with command results and QA evidence.
- [ ] Update `.planning/REQUIREMENTS.md` only for fully verified requirements.
- [ ] Update `.planning/ROADMAP.md` only if Phase 26 fully verified.
- [ ] Update `.planning/STATE.md` with accurate current/next phase after verification.
- [ ] Ensure all steps/checks are complete before creating `.DONE`.

## Completion Criteria

- [ ] AI scene schema/types exist and are bounded.
- [ ] Valid AI scene JSON renders editable objects.
- [ ] Invalid AI scene JSON fails safely without scene corruption.
- [ ] AI, Mermaid, and manual objects coexist and persist.
- [ ] Tests/build/checks pass or blocker is explicit.
- [ ] Verification doc complete.
- [ ] `.DONE` created only after real implementation/verification.

## Do NOT

- Do not implement STT command routing; Phase 29.
- Do not implement image upload; Phase 27.
- Do not implement icon libraries; Phase 28.
- Do not implement evidence links/regeneration; Phase 30.
- Do not make VPS/DNS/proxy/firewall/Caddy/Compose changes.
- Do not mark requirements complete unless verified.

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution. -->
