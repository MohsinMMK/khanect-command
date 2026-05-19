# TP-013 Phase 33 QA Evidence

Date: 2026-05-20

## Commands

- `cd apps/web && npm run test` — PASS, 20 test files, 117 tests. Existing jsdom navigation warnings during download simulations.
- `cd apps/web && npm run build` — PASS. Existing Vite large chunk warnings only.
- `cd apps/api && python manage.py check` — PASS, no issues.
- Targeted backend tests — not run; backend code not changed.

## QA coverage

- Named frames: `KhanectCanvasWorkspace.test.tsx` creates a named frame through UI and verifies frame element, label, scene-level export metadata, and save command.
- Slides export: UI exports local slides-ready Markdown and displays honest PPTX limitation; no-frame export shows unavailable error.
- PNG/SVG: `CanvasEngineHost.test.tsx` verifies Excalidraw PNG/SVG export helpers receive elements/files; full suite covers toolbar wiring.
- Markdown export: `canvasExports.test.ts` verifies diagram summary, Mermaid/source block, decisions, action items, review widgets, sources/evidence refs, and read-only integrity note.
- Mermaid/source sync warnings: workspace shows visible reverse-sync warning; render path still supports simple Mermaid updates and safe failures.
- Persistence/regression: tests cover preservation of evidence, review, layout, template, library, image, Mermaid, appState, files, and unknown Khanect metadata.

## Manual/headless note

Headless worker could not capture browser screenshots. Automated UI/unit tests, build, backend check, and code review cover required flows.
