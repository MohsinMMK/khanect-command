# Phase 26 Verification: AI Scene Objects

**Date:** 2026-05-19
**Task:** TP-006
**Status:** Verified with caveat: manual browser screenshots unavailable in headless worker; automated UI tests cover flows.

## Implementation Verified

- Bounded AI scene schema accepts rectangle, ellipse, diamond, text, line, and arrow objects.
- AI scene validation rejects invalid JSON, unsupported element types, duplicate normalized IDs, excess element counts, invalid colors, and out-of-range vectors before rendering/persistence.
- Valid AI scene JSON converts into editable Excalidraw-style canvas elements with stable `customData.khanect.source = "ai_scene"` metadata.
- AI render UI reports recoverable safe errors without calling save or replace-scene.
- AI-generated objects merge with manual and Mermaid-generated scene data.
- Pending unsaved manual engine changes and pending Mermaid render payloads are preserved when AI scene JSON renders before debounce persistence completes.
- Source metadata remains honest: Mermaid source metadata wins persisted `source_type/source_text` for mixed Mermaid+AI scenes; AI provenance is preserved in `scene_json.khanect.aiScene`.

## Command Results

| Command | Result |
|---|---|
| `cd apps/web && npm run test` | Passed: 12 files, 66 tests |
| `cd apps/web && npm run build` | Passed; Vite chunk-size warning only |
| `cd apps/api && python manage.py check` | Passed: no issues |
| Backend targeted Django tests | Not run; backend code not changed |

## Targeted Coverage

| Command | Result |
|---|---|
| `cd apps/web && npm run test -- src/canvas/aiSceneToCanvas.test.ts src/canvas/KhanectCanvasWorkspace.test.tsx src/canvas/useCanvasScenePersistence.test.ts` | Passed: 3 files, 26 tests |

## QA Evidence

Evidence saved under `.planning/phases/26-ai-scene-objects/artifacts/`:

- `command-results.md`
- `qa-notes.md`

Automated UI coverage validates:

- Valid AI scene render payload.
- Invalid AI safe failure with no save/replace.
- Manual + Mermaid + AI coexistence in persisted/reloadable scene payload.
- Pending manual edit preservation.
- Pending Mermaid render preservation.
- Source/status/error/version metadata policy.

## Requirement Evidence

- **MIXD-03:** Verified by AI schema/converter tests and workspace render test.
- **MIXD-04:** Verified by AI + Mermaid + manual coexistence tests and pending render preservation tests.
- **MIXD-05:** Verified by invalid Mermaid Phase 25 tests plus invalid AI JSON/schema no-mutate tests in Phase 26.
- **ARTC-03:** Verified by source payload preservation tests and scene JSON metadata checks.

## Caveats

- AI scene schema is intentionally bounded and does not support images, icons, smart connectors, or arbitrary engine payload passthrough; those remain later phases.
- Manual browser screenshots remain unavailable until browser harness or manual tester session is provided.

## Verdict

Phase 26 is verified complete. Proceed to Phase 27: Images in Canvas.
