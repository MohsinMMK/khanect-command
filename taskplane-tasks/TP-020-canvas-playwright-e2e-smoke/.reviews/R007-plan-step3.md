# R007 Plan Review — Step 3

Verdict: APPROVE

Step 3 plan fits prompt and current status. It covers required verification gates: browser smoke, targeted canvas tests, full web tests, build, diff check, artifact/status recording.

Required execution order:
1. `cd apps/web && npm run test:canvas:e2e`
   - If Chromium missing: `cd apps/web && npx playwright install chromium`, then rerun smoke.
   - Verify artifacts exist: `taskplane-tasks/TP-020-canvas-playwright-e2e-smoke/artifacts/canvas-e2e-smoke.png`, `canvas-e2e-smoke-result.json`, `canvas-e2e-console.log`.
2. `cd apps/web && npm run test -- src/canvas/CanvasEngineHost.test.tsx src/canvas/KhanectCanvasWorkspace.test.tsx`
3. `cd apps/web && npm run test`
4. `cd apps/web && npm run build`
5. `git diff --check`
6. Update `STATUS.md` with commands, pass/fail output summaries, artifact paths, and any remediation used.

Guardrails:
- Do not use real credentials or backend services.
- Do not commit Playwright browser binaries.
- If any gate fails, keep screenshot/JSON/log artifacts and record failure in `STATUS.md`; do not proceed to Step 4 as passing.

No blocking plan issues.
