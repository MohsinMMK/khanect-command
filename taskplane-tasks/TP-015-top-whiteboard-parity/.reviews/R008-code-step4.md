# R008 Code Review — Step 4

Verdict: REQUEST_CHANGES

## Findings

- Medium — `zoomPercent` is shell-local, not engine truth. `KhanectCanvasWorkspace.tsx:141-147` increments label from initial `100`, while `CanvasEngineHost.tsx:232-236` reads actual Excalidraw zoom. Saved scenes can load at `appState.zoom.value = 2`, wheel/keyboard/default engine zoom can change zoom, and `zoom-fit` computes arbitrary fit zoom but shell forces label to `100%` (`KhanectCanvasWorkspace.tsx:143-145`, `515`). This violates Step 4 honest/real navigation. Fix: sync zoom from engine `appState.zoom.value` on change/navigation, or remove exact percent and show non-numeric reset control until synced.

## Checks run

- `git diff 59622cfab59549b1e70430fd3115acd6e2ee91b1..HEAD --name-only`
- `git diff 59622cfab59549b1e70430fd3115acd6e2ee91b1..HEAD`
- `cd apps/web && npm run test -- src/canvas/KhanectCanvasWorkspace.test.tsx src/canvas/CanvasEngineHost.test.tsx` — pass, 39 tests
- `cd apps/web && npm run build` — pass, existing chunk-size warning
