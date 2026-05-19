# Task: TP-007 - Phase 27 Images in Canvas

**Created:** 2026-05-19
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Work touches canvas ingestion, validation, scene persistence, and export behavior. Data safety and file validation need plan and code review.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 1, Security: 1, Reversibility: 1

## Mission

Complete Phase 27: Images in Canvas. Users should be able to add images to Khanect Canvas through upload/paste/drag-drop where supported, invalid files should fail validation safely, image metadata should persist with scene elements, and export behavior should include images or report honest unsupported cases.

## Dependencies

- **Task:** TP-006 Phase 26 AI Scene Objects complete.
- **External:** No VPS/DNS/proxy/firewall/Caddy/Compose changes are allowed.

## Context to Read First

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `.planning/REQUIREMENTS.md` — MEDI-01/02/03.
- `.planning/ROADMAP.md` — Phase 27 success criteria.
- `.planning/STATE.md` — current milestone state.
- `.planning/phases/27-images-in-canvas/27-CONTEXT.md` — Phase 27 constraints.
- `.planning/phases/27-images-in-canvas/27-01-PLAN.md` — implementation plan.
- `.planning/phases/26-ai-scene-objects/26-VERIFICATION.md` — mixed scene regression context.
- `.planning/phases/24-core-drawing-tools/24-VERIFICATION.md` — export/manual regression context.

## Environment

- **Workspace:** `apps/web` primarily; `apps/api` if image storage/upload backend support is required.
- **Services required:** Local web test/build tooling.

## File Scope

- `apps/web/src/**/*canvas*`
- `apps/web/src/**/*Canvas*`
- `apps/web/src/**/*.test.*`
- `apps/api/core/**/*canvas*`
- `apps/api/core/**/*artifact*`
- `apps/api/core/tests/**/*canvas*`
- `.planning/phases/27-images-in-canvas/*`
- `.planning/phases/27-images-in-canvas/artifacts/*`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `taskplane-tasks/TP-007-phase-27-images-in-canvas/*`

## Steps

### Step 0: Preflight

- [ ] Required docs and task files exist.
- [ ] Phase 24/25/26 verification and current canvas architecture understood.
- [ ] Current image/file support and export path located.

### Step 1: Inspect and design image ingestion

**Plan-review checkpoint**

- [ ] Identify current Excalidraw/file APIs and persistence support for files.
- [ ] Decide upload, paste, and drag/drop support boundaries.
- [ ] Define validation policy for type, size, and dimensions.
- [ ] Record approach/risks in `STATUS.md`.
- [ ] Run targeted existing canvas tests before changes.

### Step 2: Implement image ingestion and validation

- [ ] Add upload path for supported image files.
- [ ] Add paste and/or drag/drop path where feasible; document unsupported cases honestly.
- [ ] Validate image type, size, and dimensions before storage/render.
- [ ] Show recoverable validation errors without scene corruption.

### Step 3: Persistence and export behavior

- [ ] Link image file metadata to scene elements.
- [ ] Ensure image elements persist after refresh.
- [ ] Ensure PNG/SVG export includes images or reports honest unsupported state.
- [ ] Preserve manual, Mermaid, and AI generated scene data.

### Step 4: Testing and QA

- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run backend check: `python manage.py check` from `apps/api`.
- [ ] If backend upload/storage code changed, run targeted Django tests.
- [ ] QA validates upload/paste/drop support, validation errors, refresh persistence, and export behavior.
- [ ] Evidence saved under `.planning/phases/27-images-in-canvas/artifacts/`.

### Step 5: Documentation and delivery

**Code review checkpoint**

- [ ] Create `.planning/phases/27-images-in-canvas/27-VERIFICATION.md` with command results and QA evidence.
- [ ] Update `.planning/REQUIREMENTS.md` only for fully verified requirements.
- [ ] Update `.planning/ROADMAP.md` only if Phase 27 fully verified.
- [ ] Update `.planning/STATE.md` with accurate current/next phase after verification.
- [ ] Ensure all steps/checks are complete before creating `.DONE`.

## Completion Criteria

- [ ] Supported image ingestion path exists.
- [ ] Invalid files fail safe validation.
- [ ] Image metadata links to scene elements.
- [ ] Images persist after refresh.
- [ ] Export behavior is verified or honest limitation documented.
- [ ] Tests/build/checks pass or blocker is explicit.
- [ ] Verification doc complete.
- [ ] `.DONE` created only after real implementation/verification.

## Do NOT

- Do not implement icon libraries; Phase 28.
- Do not implement STT command routing; Phase 29.
- Do not implement full export workflows; Phase 33.
- Do not make VPS/DNS/proxy/firewall/Caddy/Compose changes.
- Do not mark requirements complete unless verified.

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution. -->
