## Code Review: Step 3: Render supported Mermaid into editable canvas objects

### Verdict: REVISE

### Summary
Converter covers stated simple flowchart subset and invalid syntax fails without save. Blocking gaps remain: render action replaces existing scene instead of merging with manual objects, and current canvas engine may not visibly load generated objects after click. Quality checks skipped: no `.pi` test commands and `apps/web/package.json` has no `typecheck`, `lint`, or `format:check` scripts.

### Issues Found
1. **[apps/web/src/canvas/KhanectCanvasWorkspace.tsx:78] [important]** — `requestMermaidRender` saves `result.scene` directly, dropping existing manual elements/files/appState. This breaks “Mermaid-generated and manually added objects coexist”; test name claims coexistence but never asserts `manual-note` remains in saved payload. Fix: merge generated Mermaid elements into current scene (or replace only prior Mermaid-generated elements by `customData.khanect.source === "mermaid"`) while preserving manual elements/files/appState, and add assertion that manual element survives.
2. **[apps/web/src/canvas/KhanectCanvasWorkspace.tsx:88] [important]** — render click only calls `scheduleSave`; it does not update mounted Excalidraw scene. `CanvasEngineHost` passes `initialData` at mount (`CanvasEngineHost.tsx:108`, `:261`) and is keyed by stable scene id, so generated objects may be saved but not appear/editable until remount/refresh. Fix: add explicit engine command/API path to `updateScene` with converted merged scene, or remount host with render revision after successful conversion.

### Pattern Violations
- None beyond blocking behavior above.

### Test Gaps
- Add test proving existing manual objects remain after Mermaid render.
- Add integration/host test proving converted Mermaid objects become current editable canvas scene immediately after click, not only persisted payload.

### Suggestions
- Consider idempotent re-render: replace previous Mermaid-generated objects by metadata instead of appending duplicates on repeated clicks.
