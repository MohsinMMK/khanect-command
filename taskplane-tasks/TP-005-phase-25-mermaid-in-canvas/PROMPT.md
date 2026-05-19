# Task: TP-005 - Phase 25 Mermaid in Canvas

**Created:** 2026-05-19
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Work spans frontend canvas/artifact UI and may touch backend artifact/canvas APIs. It adapts existing persistence patterns without auth or infrastructure changes, but safe failure and data integrity need code review.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 1, Security: 0, Reversibility: 2

## Canonical Task Folder

```text
D:/Khanect Command/taskplane-tasks/TP-005-phase-25-mermaid-in-canvas/
├── PROMPT.md
├── STATUS.md
├── .reviews/
└── .DONE
```

## Mission

Complete Phase 25: Mermaid in Canvas. Users should be able to open a generated Mermaid artifact directly in Khanect Canvas, see original Mermaid source, render supported flowcharts into editable canvas objects, mix Mermaid-generated and manual objects, and recover safely from invalid Mermaid without corrupting saved scenes.

## Dependencies

- **Task:** TP-004 Phase 24 Core Drawing Tools complete.
- **External:** No VPS/DNS/proxy/firewall/Caddy/Compose changes are allowed.

## Context to Read First

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `.planning/REQUIREMENTS.md` — MIXD-01/02/04/05 and ARTC-02.
- `.planning/ROADMAP.md` — Phase 25 success criteria.
- `.planning/STATE.md` — current milestone state.
- `.planning/phases/25-mermaid-in-canvas/25-CONTEXT.md` — Phase 25 constraints.
- `.planning/phases/25-mermaid-in-canvas/25-01-PLAN.md` — implementation plan.
- `.planning/phases/24-core-drawing-tools/24-VERIFICATION.md` — Phase 24 regression context.
- `.planning/phases/23-scene-persistence/23-VERIFICATION.md` — persistence/source metadata context.

## Environment

- **Workspace:** `apps/web` primarily; `apps/api` if artifact/canvas API support is needed.
- **Services required:** Local web test/build tooling. Browser QA may start local dev servers as needed.

## File Scope

- `apps/web/src/**/*canvas*`
- `apps/web/src/**/*Canvas*`
- `apps/web/src/**/*Artifact*`
- `apps/web/src/**/*.test.*`
- `apps/api/core/**/*canvas*`
- `apps/api/core/**/*artifact*`
- `apps/api/core/tests/**/*canvas*`
- `.planning/phases/25-mermaid-in-canvas/*`
- `.planning/phases/25-mermaid-in-canvas/artifacts/*`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `taskplane-tasks/TP-005-phase-25-mermaid-in-canvas/*`

## Steps

### Step 0: Preflight

- [ ] Required docs and task files exist.
- [ ] Phase 24 verification and current canvas architecture understood.
- [ ] Existing artifact/source metadata and open-in-canvas paths located.

### Step 1: Inspect Mermaid/artifact integration design

**Plan-review checkpoint**

- [ ] Identify current canvas scene/source fields and artifact APIs.
- [ ] Determine supported Mermaid subset for Phase 25, starting with simple flowcharts.
- [ ] Decide conversion strategy to editable canvas elements while preserving source.
- [ ] Record approach and risks in `STATUS.md`.
- [ ] Run targeted existing canvas/artifact tests before changes.

### Step 2: Implement Mermaid source and open-in-canvas flow

- [ ] Mermaid source can be stored/read beside canvas scene using existing metadata where possible.
- [ ] Canvas UI shows original Mermaid source/fallback beside the editable scene.
- [ ] Generated Mermaid artifact offers direct open-in-Khanect-Canvas path.
- [ ] Invalid/missing source states are honest and recoverable.

### Step 3: Render supported Mermaid into editable canvas objects

- [ ] Supported Mermaid flowchart nodes render as editable canvas objects.
- [ ] Supported Mermaid edges render as editable lines/arrows/connectors where available.
- [ ] Mermaid-generated and manually added objects coexist in the same saved scene.
- [ ] Invalid Mermaid fails without mutating/corrupting the saved scene.
- [ ] Unsupported Mermaid syntax is documented or shown honestly.

### Step 4: Testing and browser QA

- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run backend check: `python manage.py check` from `apps/api`.
- [ ] If backend canvas/artifact code changed, run targeted Django tests.
- [ ] Browser QA validates open-in-canvas, source visibility, valid Mermaid render, manual coexistence, persistence after refresh, invalid Mermaid safe failure.
- [ ] Screenshots saved under `.planning/phases/25-mermaid-in-canvas/artifacts/`.

### Step 5: Documentation and delivery

**Code review checkpoint**

- [ ] Create `.planning/phases/25-mermaid-in-canvas/25-VERIFICATION.md` with command results and browser QA evidence.
- [ ] Update `.planning/REQUIREMENTS.md` only for fully verified requirements.
- [ ] Update `.planning/ROADMAP.md` only if Phase 25 fully verified.
- [ ] Update `.planning/STATE.md` with accurate current/next phase after verification.
- [ ] Ensure all steps/checks are complete before creating `.DONE`.

## Documentation Requirements

**Must Update:**
- `.planning/phases/25-mermaid-in-canvas/25-VERIFICATION.md` — final evidence.
- `taskplane-tasks/TP-005-phase-25-mermaid-in-canvas/STATUS.md` — discoveries and execution state.

**Check If Affected:**
- `.planning/REQUIREMENTS.md` — mark only verified MIXD/ARTC items complete.
- `.planning/ROADMAP.md` — mark Phase 25 complete only if verified.
- `.planning/STATE.md` — update current/next phase accurately.

## Completion Criteria

- [ ] Mermaid source stored/read and visible beside canvas.
- [ ] Generated Mermaid artifact opens directly in Khanect Canvas.
- [ ] Supported Mermaid flowchart renders into editable canvas objects.
- [ ] Mermaid-generated and manual objects coexist, save, and reload.
- [ ] Invalid Mermaid fails safely without scene corruption.
- [ ] Required tests/build/checks pass or blocker is explicit.
- [ ] Browser QA evidence exists.
- [ ] Verification doc is complete.
- [ ] `.DONE` created only after real implementation/verification.

## Git Commit Convention

Commits happen at step boundaries. All commits MUST include TP-005:

- `feat(TP-005): complete Step N — description`
- `fix(TP-005): description`
- `test(TP-005): description`
- `docs(TP-005): description`

## Do NOT

- Do not implement AI scene object generation; Phase 26.
- Do not implement image upload; Phase 27.
- Do not implement icon libraries; Phase 28.
- Do not implement STT command routing; Phase 29.
- Do not make VPS/DNS/proxy/firewall/Caddy/Compose changes.
- Do not corrupt or overwrite existing manual canvas scenes when Mermaid parsing fails.
- Do not mark requirements complete unless verified.

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution. -->
