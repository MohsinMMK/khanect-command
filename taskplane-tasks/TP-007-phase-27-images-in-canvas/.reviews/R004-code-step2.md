## Code Review: Step 2: Implement image ingestion and validation

### Verdict: REVISE

### Summary
Implementation covers upload, image paste/drop, MIME/size/dimension validation, and tests for valid/invalid decode paths. Build passed; targeted image/workspace tests passed. Blocking gap: unsupported file drops are not safely intercepted, so invalid dropped files can fall through to browser/Excalidraw default behavior instead of recoverable validation.

### Issues Found
1. **[apps/web/src/canvas/KhanectCanvasWorkspace.tsx:119] [important]** — `handleCanvasDrop` returns before `preventDefault()` when dropped files contain no `image/*`. Browser default drop behavior can navigate/open dropped local files or let Excalidraw mutate scene, and no validation error is shown. Fix: for any `dataTransfer.files.length > 0`, call `preventDefault()`/`stopPropagation()`, route through `requestImageAdd`, and show existing unsupported-file message when no supported image exists.

### Pattern Violations
- None found.

### Test Gaps
- Add workspace test asserting non-image file drop calls `preventDefault()` (or equivalent) and displays recoverable unsupported-file status without changing command.

### Suggestions
- Quality config has no declared `typecheck`, `lint`, or `format:check` script. I ran `cd apps/web && npm run build` and targeted `npm run test -- src/canvas/imageIngestion.test.ts src/canvas/KhanectCanvasWorkspace.test.tsx`; both passed.
