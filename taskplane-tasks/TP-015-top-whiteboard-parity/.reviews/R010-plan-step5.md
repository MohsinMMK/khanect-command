# R010 Plan Review — Step 5: Tests and dual browser QA

Verdict: **APPROVE with required coverage details**

Step 5 plan matches prompt: add/update tests, run targeted tests, full web tests, build, Playwright after evidence, agent-browser attempt. Good sequence. No infra/deploy risk.

Required before Step 5 marked complete:

1. Test assertions must cover exact UX contract:
   - no starter/template/library/review cards open by default
   - compact toolbar visible on first paint
   - BoardMenu/sheet opens only on demand
   - inspector closed by default/no heavy no-selection panel
   - sticky, section/frame, connector/arrow, text quick-create paths still call existing insertion mechanisms
   - export still reachable and wired
   - recovery state remains polished when engine unavailable

2. Commands/results must be recorded in `STATUS.md` with pass/fail summary and artifact paths:
   - `cd apps/web && npm run test -- src/canvas/KhanectCanvasWorkspace.test.tsx src/canvas/CanvasEngineHost.test.tsx`
   - `cd apps/web && npm run test`
   - `cd apps/web && npm run build`

3. Playwright QA must include more than static screenshot:
   - after default Canvas screenshot
   - interaction evidence showing BoardMenu opens/closes
   - toolbar quick-create or menu insertion evidence
   - console log capture, especially verifying `Canvas unavailable` handling or remaining Excalidraw runtime error
   - artifacts under `taskplane-tasks/TP-015-top-whiteboard-parity/artifacts/`

4. Agent-browser attempt must record exact command and exact unavailable/success result. Missing binary may not block completion, per prompt.

5. If full suite/build fails from unrelated existing issue, do not hide it. Record exact failing command, short error summary, and whether targeted canvas tests still pass.

Plan acceptable. Proceed, but Step 5 completion depends on evidence + STATUS update, not only tests passing.
