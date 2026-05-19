# Phase 27 Verification: Images in Canvas

**Date:** 2026-05-19  
**Task:** TP-007  
**Status:** Verified with caveat: manual browser screenshots unavailable in headless worker; automated UI tests cover flows.

## Implementation Verified

- Upload path adds supported image files to Khanect Canvas through a Khanect-owned file control.
- Paste and drag/drop image file paths route through the same validated engine command.
- Unsupported URL/HTML paste and non-image drops are handled honestly; non-image file drops are intercepted to prevent browser/default engine side effects.
- Image validation rejects unsupported MIME types, files over 5 MiB, dimensions over 4096x4096 or 16MP, and corrupt/unreadable images before storage/render.
- Valid images create Excalidraw-compatible image elements linked to `files[fileId]` binary metadata and Khanect `customData` metadata.
- Image scene files persist through initial scene hydration and replace-scene rehydration.
- PNG/SVG export helpers receive image `files` payloads; export failures still surface honest error status.
- Manual, Mermaid, AI, and image scene data coexist through append/merge paths.

## Command Results

| Command | Result |
|---|---|
| `cd apps/web && npm run test` | Passed: 14 files, 78 tests. jsdom logged "Not implemented: navigation to another Document" during download-link simulation; tests passed. |
| `cd apps/web && npm run build` | Passed; Vite chunk-size warning only. |
| `cd apps/api && python manage.py check` | Passed: no issues. |
| Backend targeted Django tests | Not run; backend upload/storage code not changed. |

## Targeted Coverage

| Command | Result |
|---|---|
| `cd apps/web && npm run test -- src/canvas/CanvasEngineHost.test.tsx src/canvas/imageIngestion.test.ts src/canvas/KhanectCanvasWorkspace.test.tsx src/canvas/mermaidToCanvas.test.ts src/canvas/aiSceneToCanvas.test.ts` | Passed: 5 files, 40 tests. |
| `cd apps/web && npm run test -- src/canvas/imageIngestion.test.ts src/canvas/KhanectCanvasWorkspace.test.tsx` | Passed: 2 files, 25 tests after R004 drop-safety fix. |

## QA Evidence

Evidence saved under `.planning/phases/27-images-in-canvas/artifacts/`:

- `command-results.md`
- `qa-notes.md`

Automated UI/unit coverage validates:

- Upload image command flow.
- Paste image command flow.
- Drag/drop image command flow.
- Unsupported non-image file drop intercept with recoverable status and no command mutation.
- Unsupported MIME, oversize, over-dimension, and corrupt image safe failures with no scene/file mutation.
- Image file metadata linkage to image scene element.
- Refresh persistence via initial scene `files` hydration.
- PNG/SVG export file payload inclusion.
- Manual, Mermaid, and AI scene regression suite remains green.

## Requirement Evidence

- **MEDI-01:** Verified by workspace tests for upload, paste, and drag/drop image file command paths.
- **MEDI-02:** Verified by image validation tests for type, size, dimensions, and corrupt decode failures.
- **MEDI-03:** Verified by image metadata linkage, initial scene file persistence, replace-scene file rehydration, and export helper file-payload tests.

## Caveats

- Image storage is frontend-first inside existing scene JSON `files` payload; backend blob storage is deferred.
- Image files are limited to 5 MiB to reduce scene payload growth risk.
- Manual browser screenshots are unavailable in this headless worker; automated tests and build/check outputs are evidence.
- Browser URL/HTML clipboard image fetching is intentionally unsupported in Phase 27.

## Verdict

Phase 27 is verified complete. Proceed to Phase 28: Icons and Shape Libraries.
