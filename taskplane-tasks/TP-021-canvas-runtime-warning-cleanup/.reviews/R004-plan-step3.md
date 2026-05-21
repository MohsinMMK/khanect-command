# R004 Plan Review — Step 3: Testing & Verification

Result: APPROVE

Findings:
- Step 3 gate matches prompt: full web tests, canvas smoke, console/page error artifact review, web build.
- Step 2 fix is small and relevant. `Button` now uses `React.forwardRef`, preserves variants/classes/defaults, forwards ref to Base UI primitive, sets displayName.
- Important gap: `apps/web/e2e/canvas-smoke.mjs` only asserts max-depth/page errors. It records console errors but does not fail on generic React ref warnings. Manual JSON/log inspection remains required.

Required Step 3 execution:
- `cd apps/web && npm run test`
- `cd apps/web && CANVAS_E2E_ARTIFACT_DIR=../../taskplane-tasks/TP-021-canvas-runtime-warning-cleanup/artifacts npm run test:canvas:e2e`
- Inspect smoke result/log for no `Function components cannot be given refs`, `CollapsibleTrigger`, `Button`, `maximum update depth`, or page errors.
- `cd apps/web && npm run build`

Guardrails:
- Do not rely on smoke pass alone for ref warning cleanup.
- Prefer TP-021 artifact dir; avoid overwriting TP-020 baseline evidence.
- Record exact command outcomes and artifact paths in `STATUS.md` before Step 4.
