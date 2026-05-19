## Code Review: Step 3: Persistence and export behavior

### Verdict: APPROVE

### Summary
Step 3 changes meet persistence/export goals. `replace-scene` now rehydrates scene files via `addFiles`, initial scene files remain passed to Excalidraw, PNG/SVG export uses `getFiles()`, and added tests cover image file persistence/export paths. Quality checks passed: `cd apps/web && npm run build`; targeted test passed: `cd apps/web && npm run test -- src/canvas/CanvasEngineHost.test.tsx`.

### Issues Found
None.

### Pattern Violations
None.

### Test Gaps
- Minor: replace-scene test verifies `updateScene` but not `addFiles`; current production code does call `addFiles`, so not blocking.

### Suggestions
- Add explicit assertion that `mockApi.addFiles` receives replacement scene files, so future regressions fail closer to Step 3 requirement.
