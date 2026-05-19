# Phase 28 Command Results

| Command | Result |
|---|---|
| `cd apps/web && npm run test -- src/canvas/CanvasEngineHost.test.tsx src/canvas/KhanectCanvasWorkspace.test.tsx src/canvas/aiSceneToCanvas.test.ts src/canvas/imageIngestion.test.ts src/canvas/mermaidToCanvas.test.ts src/canvas/useCanvasScenePersistence.test.ts` | Passed: 6 files, 49 tests. jsdom logged `Not implemented: navigation to another Document` during download-link simulation; tests passed. |
| `cd apps/web && npm run test` | Passed: 14 files, 84 tests. jsdom logged `Not implemented: navigation to another Document`; tests passed. |
| `cd apps/web && npm run build` | Passed; Vite chunk-size warning only. |
| `cd apps/api && python manage.py check` | Passed: no issues. |
