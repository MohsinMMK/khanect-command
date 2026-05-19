## Code Review: Step 3: Coexistence and persistence safety

### Verdict: REVISE

### Summary
Implementation preserves saved Mermaid/AI metadata and invalid AI JSON fails before replace/save. Targeted canvas tests pass. Blocking gap: AI merge uses last persisted scene, not latest in-engine/pending scene, so unsaved manual or recently-rendered objects can be dropped.

Quality checks: no configured `typecheck`, `lint`, or `format:check` found in `.pi/taskplane-config.json` or package scripts. Ran targeted tests: `cd apps/web && npm run test -- --run src/canvas/useCanvasScenePersistence.test.ts src/canvas/KhanectCanvasWorkspace.test.tsx` — passed (2 files, 18 tests).

### Issues Found
1. **[apps/web/src/canvas/KhanectCanvasWorkspace.tsx:118] [important]** — AI scene merge reads `persistence.scene?.scene_json`, which only reflects last loaded/saved server scene. Manual edits are debounced through `scheduleSave` and live in `pendingSceneRef`/engine state until save completes; if user draws/edits, then renders AI JSON before save resolves, `replace-scene` uses stale saved scene and loses those manual objects. Same risk applies to Mermaid objects rendered moments earlier before persistence state updates. Fix: track latest canvas scene in workspace (update on every `onSceneChange`) or expose latest pending scene from persistence, then merge AI into latest current scene, not only persisted `scene`.

### Pattern Violations
- None found.

### Test Gaps
- Missing test where manual in-engine change is pending/unsaved, then AI render occurs; expected merged payload retains pending manual element.
- Missing test where Mermaid render payload is pending, then AI render occurs before save completes; expected both Mermaid and AI elements persist.

### Suggestions
- Add `sourcePayloadForCanvasSave` case for mixed Mermaid+AI scene docs/comments, since Mermaid currently wins source metadata while AI provenance lives in `scene_json.khanect.aiScene`.
