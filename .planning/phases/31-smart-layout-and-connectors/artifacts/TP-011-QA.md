# TP-011 Phase 31 QA Evidence

**Date:** 2026-05-20

## Commands

- `cd apps/web && npm run test` — PASS, 18 files, 104 tests. jsdom logged existing `Not implemented: navigation to another Document` during download-link simulations; tests passed.
- `cd apps/web && npm run build` — PASS, TypeScript build and Vite production build completed; existing chunk-size warnings only.
- `cd apps/api && python manage.py check` — PASS, no issues.
- Backend targeted tests — not run; backend code not changed.

## QA coverage

- Smart layout controls are reachable in Canvas workspace and dispatch `replace-scene` + schedule save.
- Left-to-right and top-down operations move generated shapes deterministically.
- Tidy preserves element count and improves generated-object spacing/alignment.
- Manual text, image files, customData, scene `files`, `appState`, scene-level `khanect`, source metadata, and evidence refs are preserved.
- Empty generated-object scenes show safe no-op status without saving.
- Template catalog includes architecture, flowchart, swimlane, roadmap, decision tree, action board.
- Template insertion creates editable shapes/text/arrows and attached connector metadata with `startBinding`, `endBinding`, and endpoint `boundElements` refs.
- Layout after template insertion recomputes connector `x/y/width/height/points` from moved endpoint centers.
- Phase 28 library search/insert remains covered by workspace tests.
