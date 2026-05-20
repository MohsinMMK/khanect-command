# Code Review: Step 2 — Implement empty-canvas-first layout

**Verdict:** ❌ Changes requested

## Findings

1. **Disabled zoom/navigation controls add fake visual noise**  
   `apps/web/src/canvas/KhanectCanvasWorkspace.tsx:488-493` adds disabled `−`, `+`, and `Fit soon` controls. Prompt requires real/honest navigation or removal of disabled visual noise; Step 4 also says remove disabled primary UI if not wired. Current first impression shows non-functional controls and weakens empty-canvas-first parity.

2. **Review ledger/status contradicts actual review artifact**  
   `taskplane-tasks/TP-015-top-whiteboard-parity/STATUS.md:89-93,119-124` leaves Reviews table empty and records `Review R003 | plan Step 2: APPROVE`, but added `R003-plan-step2.md` says `❌ Changes requested`. This makes step gating unreliable.

## Checked

- Ran `git diff c38a452cffda1234d6b30b62209180709fce34b3..HEAD --name-only`.
- Reviewed full diff and changed canvas/status files.
- Ran targeted tests: `cd apps/web && npm run test -- src/canvas/KhanectCanvasWorkspace.test.tsx src/canvas/CanvasEngineHost.test.tsx` — 2 files, 39 tests passed.

## Required fixes

- Remove disabled zoom/fit controls from Step 2, or wire real behavior now with tests.
- Correct `STATUS.md` review table/history to match real R003 verdict before marking Step 2 plan approved.
