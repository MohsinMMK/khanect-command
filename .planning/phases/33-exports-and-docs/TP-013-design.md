# TP-013 Phase 33 Design: Exports and Docs

## Frame metadata and UI

- Add local canvas export helpers under `apps/web/src/canvas/` so metadata transforms stay engine-agnostic.
- Named frame element shape: Excalidraw-compatible rectangle element with `type: "frame"` where supported. If engine mock/runtime treats frame as plain element, keep JSON-safe fields and preserve through scene persistence.
- Frame element `customData.khanect.frame` schema:
  - `id`: stable frame id matching element id.
  - `name`: user-visible frame name.
  - `order`: numeric slide order.
  - `createdAt`: ISO timestamp.
  - `kind`: `"presentation_frame"`.
- Scene-level `khanect.exports.frames[]` index mirrors frame ids/names/order/bounds for quick Markdown/slides export and recovery if element order changes.
- UI: add frame name input plus `Add named frame` control in workspace export panel. New frames appear offset deterministically from current element count, are editable/resizable on canvas, and save via existing `replace-scene` + `scheduleSave` path.

## Presentation/slides export strategy

- No PPTX dependency exists in `apps/web/package.json`; do not claim PPTX binary generation.
- Implement honest local slides-ready export as Markdown (`khanect-canvas-slides-YYYY-MM-DD.md`) generated from named frames.
- Each slide section includes frame name, order, bounds, element count inside bounds, text snippets inside bounds, evidence refs, review metadata summary, and source metadata.
- If no named frames exist, export reports unavailable/error status: user must create frames first. No fake success.
- Optional future PPTX can be added only with real dependency and binary generation tests.

## PNG/SVG export strategy

- Keep `CanvasEngineHost` Excalidraw paths: `exportToBlob({ mimeType: "image/png" })` for PNG and `exportToSvg` + serialized SVG Blob for SVG.
- Extend export format union to include `slides` and `markdown`; only visual formats are handled by engine host because they need Excalidraw API/files.
- Preserve current failure behavior: empty canvas unavailable, export exceptions return visible `error` status, success says download started not completed.

## Technical Markdown export content

Export filename: `khanect-canvas-technical-YYYY-MM-DD.md`.

Sections:
1. Title and meeting context (`meeting.title`, `meeting.id`, status, saved scene version when available).
2. Diagram summary: element counts by type, named frames, source type, Mermaid/source availability, files count.
3. Mermaid/source block when present, with sync warning if rendered canvas may diverge from source.
4. Decisions: sticky notes with `review.stickyCategory === "decision"`, decision section widget text, and evidence refs typed `decision`.
5. Action items: sticky notes with `review.stickyCategory === "action"`, action-items section widget text, and evidence refs typed `action_item`.
6. Review widgets: comments, annotations, votes, priority, sticky/section counts.
7. Sources/evidence: object evidence refs with type/id/label/snippet/status.
8. Preservation note: export is read-only and does not mutate scene JSON.

## Mermaid/source sync support and warnings

Supported path:
- Existing Mermaid source can be rendered into editable objects via `convertMermaidToCanvasScene` for simple `flowchart`/`graph` directions and simple nodes/arrows.
- Safe render updates merge into current scene via existing Mermaid merge path and preserve non-Mermaid objects/metadata.

Unsupported path:
- Reverse sync from arbitrary canvas edits back to Mermaid is not supported.
- Unsupported Mermaid syntax or parse failures must show visible warning/status and must not save partial scene changes.
- Markdown export should include source plus warning when source exists: source may be stale after manual canvas edits.
- UI copy should say `Render supported Mermaid` or `Source sync warning`, not `PPTX ready` or `synced` unless verified.

## Preservation and no-fake-success rules

- All helpers must preserve `scene.elements`, `scene.appState`, `scene.files`, scene-level `khanect`, and unknown `customData.khanect` fields.
- Frame/review/export transforms may append metadata but must not strip evidence refs, review widgets, layout/template/library/image metadata, Mermaid metadata, or files.
- Export functions are deterministic/local and return visible error/unavailable states when inputs are missing or browser download/export fails.
- Do not create `.DONE`; runtime owns it.

## Risks and mitigations

- Excalidraw frame element compatibility may vary in v0.18.1. Mitigation: create JSON-safe frame metadata and tests; if runtime rejects `type: "frame"`, use visible rectangle fallback with `customData.khanect.frame` while keeping honest label.
- Browser download assertions in jsdom can log navigation warnings. Mitigation: mock URL/link behavior where possible; assert status/calls.
- Markdown extraction from arbitrary Excalidraw text can be noisy. Mitigation: bounded snippets, deterministic categorization from existing review/evidence metadata.
- PPTX expectations can be misunderstood. Mitigation: UI/file label says slides-ready Markdown and docs explain PPTX limitation.

## Baseline test result

Before source changes, dependencies were absent and first targeted run failed with `'vitest' is not recognized`; `cd apps/web && npm ci` installed locked dependencies. Baseline targeted tests then passed:

```bash
cd apps/web && npm run test -- src/canvas/CanvasEngineHost.test.tsx src/canvas/KhanectCanvasWorkspace.test.tsx src/canvas/reviewWidgets.test.ts src/canvas/mermaidToCanvas.test.ts src/canvas/aiSceneToCanvas.test.ts src/canvas/smartLayout.test.ts src/canvas/canvasTemplates.test.ts
```

Result: PASS — 7 test files, 62 tests. Existing jsdom navigation warnings appeared during download-link simulations.
