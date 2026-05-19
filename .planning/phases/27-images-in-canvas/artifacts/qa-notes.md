# Phase 27 QA Notes

Date: 2026-05-19

Automated QA coverage completed in worker:

- Upload image support: `KhanectCanvasWorkspace.test.tsx` verifies file input routes supported image file to `add-image-file` engine command.
- Paste image support: workspace test verifies clipboard image files route to same command with recoverable status.
- Drag/drop support: workspace test verifies dropped image files route to same command.
- Unsupported drop safety: workspace test verifies non-image file drops call `preventDefault()` and `stopPropagation()`, show recoverable unsupported-file status, and do not change engine command.
- Validation errors: `imageIngestion.test.ts` verifies unsupported MIME, oversize file, corrupt read/decode failure, and over-dimension failures return errors without calling `addFiles` or `updateScene`.
- Refresh persistence: `CanvasEngineHost.test.tsx` verifies initial scene `files` survive normalization into Excalidraw initial data.
- Export behavior: `CanvasEngineHost.test.tsx` verifies PNG and SVG export helpers receive `files` containing image `fileId` data.
- Mixed scene regression: full web suite covers manual, Mermaid, AI scene, persistence, and image tests together.

Manual browser screenshots were not captured in this headless worker. Evidence is automated tests/build/check output plus notes.
