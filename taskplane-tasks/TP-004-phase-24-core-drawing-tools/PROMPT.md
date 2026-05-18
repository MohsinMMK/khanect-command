# Task: TP-004 - Phase 24 Core Drawing Tools

**Created:** 2026-05-18
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Frontend canvas controls and tests touch one service with existing Excalidraw patterns. No auth/security or data migrations; persistence regression risk means code review required.
**Score:** 4/8 — Blast radius: 1, Pattern novelty: 1, Security: 0, Reversibility: 2

## Canonical Task Folder

```text
D:/Khanect Command/taskplane-tasks/TP-004-phase-24-core-drawing-tools/
├── PROMPT.md
├── STATUS.md
├── .reviews/
└── .DONE
```

## Mission

Complete Phase 24 of v1.3 Khanect Canvas by making the existing meeting canvas usable for manual diagram editing. Wire Khanect-branded controls to the canvas engine, add safe destructive actions and shortcut guidance, verify export smoke behavior, and preserve Phase 22/23 save/load behavior.

## Dependencies

- **Task:** TP-002 scene persistence runtime smoke complete.
- **Task:** TP-003 canvas shell browser QA complete.
- **External:** No VPS/DNS/proxy/firewall/Caddy/Compose changes are allowed.

## Context to Read First

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `.planning/REQUIREMENTS.md` — requirements CANV-03 and CANV-05.
- `.planning/ROADMAP.md` — Phase 24 success criteria.
- `.planning/STATE.md` — current milestone state.
- `.planning/phases/24-core-drawing-tools/24-CONTEXT.md` — Phase 24 constraints.
- `.planning/phases/24-core-drawing-tools/24-01-PLAN.md` — implementation plan.
- `.planning/phases/22-canvas-shell/22-VERIFICATION.md` — regression context.
- `.planning/phases/23-scene-persistence/23-VERIFICATION.md` — persistence/save-state regression context.

## Environment

- **Workspace:** `apps/web` primarily; `apps/api` check only unless backend is touched.
- **Services required:** Local web test/build tooling. Browser QA may start local dev servers as needed.

## File Scope

- `apps/web/src/**/*Canvas*`
- `apps/web/src/**/*canvas*`
- `apps/web/src/**/*.test.*`
- `.planning/phases/24-core-drawing-tools/*`
- `.planning/phases/24-core-drawing-tools/artifacts/*`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `taskplane-tasks/TP-004-phase-24-core-drawing-tools/*`

## Steps

### Step 0: Preflight

- [ ] Required docs and task files exist.
- [ ] Existing canvas components/tests located.
- [ ] Current Phase 22/23 verification state understood.

### Step 1: Inspect and design tool wiring

**Plan-review checkpoint**

- [ ] Identify current Khanect Canvas toolbar/chrome and Excalidraw adapter/API boundaries.
- [ ] Determine supported API calls for selecting tools, clearing scene, undo/redo, and exporting.
- [ ] Record discovered implementation approach in `STATUS.md`.
- [ ] Run targeted existing canvas tests before changes.

**Artifacts:**
- `taskplane-tasks/TP-004-phase-24-core-drawing-tools/STATUS.md` (modified)

### Step 2: Implement core drawing controls

- [ ] Wire Khanect controls for select, rectangle, diamond, ellipse, line, arrow, text, freehand/draw, and eraser where supported.
- [ ] Add or expose controls/help for select/move/resize/delete/undo/redo behavior.
- [ ] Add clear-canvas flow that requires explicit confirmation before deleting content.
- [ ] Preserve Phase 23 save-state and scene persistence behavior.

**Artifacts:**
- `apps/web/src/**/*Canvas*` (modified as needed)
- `apps/web/src/**/*canvas*` (modified as needed)

### Step 3: Export smoke and user guidance

- [ ] Add PNG/SVG export smoke actions if safely supported by current engine.
- [ ] If export support is limited, show honest unavailable/error state instead of silent failure.
- [ ] Add Khanect-branded keyboard shortcut/help guidance.
- [ ] Add/adjust tests covering controls, clear confirmation, shortcut/help UI, export smoke/unavailable state, and persistence regression.

**Artifacts:**
- `apps/web/src/**/*.test.*` (modified as needed)

### Step 4: Testing and browser QA

- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run backend check: `python manage.py check` from `apps/api`.
- [ ] If backend canvas code changed, run `python manage.py test core.tests.test_canvas_scenes` from `apps/api`.
- [ ] Browser QA: create rectangle, diamond, ellipse, line, arrow, text, freehand; select/move/resize/delete; eraser; undo/redo; clear confirmation; refresh persistence; export smoke/honest state.
- [ ] Save screenshots under `.planning/phases/24-core-drawing-tools/artifacts/`.

### Step 5: Documentation and delivery

**Code review checkpoint**

- [ ] Create `.planning/phases/24-core-drawing-tools/24-VERIFICATION.md` with command results, browser QA evidence, and known gaps.
- [ ] Update `.planning/REQUIREMENTS.md` only if CANV-03 is fully verified.
- [ ] Update `.planning/ROADMAP.md` only if Phase 24 is fully verified.
- [ ] Update `.planning/STATE.md` with accurate current/next phase after verification.
- [ ] Ensure all steps/checks are complete before creating `.DONE`.

## Documentation Requirements

**Must Update:**
- `.planning/phases/24-core-drawing-tools/24-VERIFICATION.md` — add final evidence.
- `taskplane-tasks/TP-004-phase-24-core-drawing-tools/STATUS.md` — track discoveries and execution.

**Check If Affected:**
- `.planning/REQUIREMENTS.md` — mark CANV-03 complete only if verified.
- `.planning/ROADMAP.md` — mark Phase 24 complete only if verified.
- `.planning/STATE.md` — update current/next phase accurately.

## Completion Criteria

- [ ] Core manual tool controls are implemented or documented with honest unsupported states.
- [ ] Clear canvas requires confirmation.
- [ ] Shortcut/help guidance is present.
- [ ] Export smoke path works or honest unavailable/error state is visible.
- [ ] Existing Phase 23 persistence/save-state behavior remains green.
- [ ] Required tests/build/checks pass or blocker is explicit.
- [ ] Browser QA evidence exists.
- [ ] Verification doc is complete.
- [ ] `.DONE` created only after real implementation/verification.

## Git Commit Convention

Commits happen at step boundaries. All commits MUST include TP-004:

- `feat(TP-004): complete Step N — description`
- `fix(TP-004): description`
- `test(TP-004): description`
- `docs(TP-004): description`

## Do NOT

- Do not integrate invalid prior orch branches `orch/acer-20260519T010046` or `orch/acer-20260519T010142`; they only contain premature `.DONE` artifacts.
- Do not implement Mermaid, AI generation, images, libraries, STT routing, evidence links, layout intelligence, review widgets, or exports beyond Phase 24 smoke behavior.
- Do not make VPS/DNS/proxy/firewall/Caddy/Compose changes.
- Do not skip tests or browser QA.
- Do not mark requirements complete unless verified.

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution. -->
