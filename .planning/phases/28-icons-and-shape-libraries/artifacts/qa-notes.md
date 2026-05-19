# Phase 28 QA Notes

Automated QA performed in headless worker.

- UI insert/search: `KhanectCanvasWorkspace.test.tsx` verifies technical library panel renders required symbols, search filters to Queue, and insert emits/saves replace-scene payload with editable library metadata.
- Empty/loading state: `KhanectCanvasWorkspace.test.tsx` verifies missing search reports honest empty state and loading save state blocks insert.
- AI known icon: `aiSceneToCanvas.test.ts` verifies `library_icon` with semanticName `api` renders editable AI scene library elements.
- AI missing fallback: `aiSceneToCanvas.test.ts` verifies missing `gpu_cluster` falls back to labeled safe rectangle with warning.
- Persistence/reload/export: `CanvasEngineHost.test.tsx` verifies library customData hydrates through initial scene and passes to PNG export.
- Regression: targeted canvas suite and full web suite verify manual, Mermaid, AI, and image data remain preserved.
