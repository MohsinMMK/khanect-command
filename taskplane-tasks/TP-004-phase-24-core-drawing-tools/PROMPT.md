# TP-004: Phase 24 Core Drawing Tools

## Objective

Complete Phase 24 of v1.3 Khanect Canvas: Core Drawing Tools.

Make the canvas usable for manual diagrams while preserving Phase 22/23 behavior.

## Source Docs

Read first:

- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `.planning/phases/24-core-drawing-tools/24-CONTEXT.md`
- `.planning/phases/24-core-drawing-tools/24-01-PLAN.md`
- Existing Phase 22/23 verification docs

## Requirements

Implement and verify:

- **CANV-03:** User can create and edit basic diagram objects: shapes, text, arrows, lines, freehand marks, and eraser actions.
- **CANV-05 regression:** Save states remain honest: saving, saved, failed, conflict/error.

## Required Product Behavior

1. Toolbar/tool controls support:
   - select
   - rectangle
   - diamond
   - ellipse
   - line
   - arrow
   - text
   - freehand/draw
   - eraser
2. User can edit manual objects:
   - select
   - move
   - resize
   - delete
   - undo
   - redo
3. Clear canvas requires explicit confirmation.
4. Keyboard shortcut/help guidance exists in Khanect-branded UI.
5. PNG/SVG export smoke works for manual scenes if safely available. If engine/API limitations block this, surface honest unavailable/error state and document it.
6. Existing save/load/refresh behavior does not regress.
7. Excalidraw license/attribution remains intact.

## Out of Scope

- Mermaid conversion/rendering (Phase 25)
- AI scene objects (Phase 26)
- Image upload/paste/drop (Phase 27)
- Icon/shape libraries (Phase 28)
- STT command routing (Phase 29)
- VPS/DNS/proxy/firewall/Caddy/Compose changes

## Verification Required

Run applicable commands and record results:

- `npm run test` from `apps/web`
- `npm run build` from `apps/web`
- `python manage.py check` from `apps/api`
- If backend canvas code changes: `python manage.py test core.tests.test_canvas_scenes`

Browser QA required:

- Open canvas from meeting workflow.
- Create rectangle, diamond, ellipse, line, arrow, text, freehand.
- Select/move/resize/delete.
- Eraser works or honest limitation documented.
- Undo/redo works.
- Clear canvas prompts confirmation.
- Refresh preserves manual scene.
- Export smoke path works or honest unavailable/error visible.
- Save screenshots to `.planning/phases/24-core-drawing-tools/artifacts/`.

## Documentation Required

Create/update:

- `.planning/phases/24-core-drawing-tools/24-VERIFICATION.md`
- `.planning/REQUIREMENTS.md` only mark Phase 24 requirements complete if fully verified.
- `.planning/ROADMAP.md` only mark Phase 24 complete if fully verified.
- `.planning/STATE.md` with accurate current/next phase after completion.

## Done Criteria

- All code changes committed.
- Tests/build/checks pass or documented with explicit blocker.
- Browser QA evidence exists.
- Verification doc explains evidence and gaps.
- `.DONE` file created only when Phase 24 is genuinely complete.
