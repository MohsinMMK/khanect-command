# Phase 28 Verification: Icons and Shape Libraries

**Date:** 2026-05-19  
**Task:** TP-008  
**Status:** Verified with caveat: manual browser screenshots unavailable in headless worker; automated UI tests cover flows.

## Implementation Verified

- Khanect Canvas includes searchable/browsable technical library UI.
- Library catalog includes required semantic symbols: users, client, API, database, queue, cache, worker, AI model, search, storage, server, and cloud.
- User insert path creates editable Excalidraw-compatible library elements with Khanect metadata.
- Empty search results and loading/saved-state insert constraints are shown honestly.
- AI scene JSON supports `library_icon` elements with semantic names.
- Known AI semantic icon requests render editable library elements.
- Missing AI semantic icon requests fall back to labeled safe shapes with warnings instead of corrupting scenes.
- Library metadata persists through scene hydration/reload and is passed to PNG export.
- Manual, Mermaid, AI, and image scene data remain preserved by regression tests.

## Command Results

| Command | Result |
|---|---|
| `cd apps/web && npm run test -- src/canvas/CanvasEngineHost.test.tsx src/canvas/KhanectCanvasWorkspace.test.tsx src/canvas/aiSceneToCanvas.test.ts src/canvas/imageIngestion.test.ts src/canvas/mermaidToCanvas.test.ts src/canvas/useCanvasScenePersistence.test.ts` | Passed: 6 files, 49 tests. jsdom logged `Not implemented: navigation to another Document` during download-link simulation; tests passed. |
| `cd apps/web && npm run test` | Passed: 14 files, 84 tests. jsdom logged `Not implemented: navigation to another Document`; tests passed. |
| `cd apps/web && npm run build` | Passed; Vite chunk-size warning only. |
| `cd apps/api && python manage.py check` | Passed: no issues. |
| Backend targeted Django tests | Not run; backend code not changed. |

## Targeted Coverage

Automated UI/unit coverage validates:

- Technical library panel renders required symbols.
- Search filters catalog results.
- Insert command emits/saves replace-scene payload containing editable library metadata.
- Missing search results show honest empty state.
- Loading scene state blocks insertion honestly.
- AI `library_icon` with semanticName `api` converts to editable library elements.
- AI missing semanticName `gpu_cluster` falls back to labeled rectangle and warning.
- Library customData hydrates from initial scene and reaches PNG export helper.
- Manual, Mermaid, AI, and image regression coverage remains green.

## QA Evidence

Evidence saved under `.planning/phases/28-icons-and-shape-libraries/artifacts/`:

- `command-results.md`
- `qa-notes.md`

## Requirement Evidence

- **LIBR-01:** Verified by workspace tests for searchable technical library UI, required catalog entries, honest empty/loading states, and insert path saving editable library metadata.
- **LIBR-02:** Verified by AI scene converter tests for known semantic icon rendering and missing semantic icon safe fallback.
- **DIAG-05:** Verified for Phase 28 library portion by user insert/search and required technical architecture/workflow symbols. Broader connector intelligence/templates remain Phase 31 scope.

## Caveats

- Library icons are first-party approximate editable primitives, not external branded icon packs.
- Manual browser screenshots are unavailable in this headless worker; automated tests, build, and backend check are evidence.
- Shape/icon libraries are bounded to the Phase 28 catalog. Templates, smart layout, and connector intelligence remain Phase 31 scope.

## Verdict

Phase 28 is verified complete. Proceed to Phase 29: STT Command to Canvas.
