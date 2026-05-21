# Plan Review — Step 2: Implement browser smoke

Verdict: **APPROVE**

## Findings

No blocking findings.

## Review notes

- Step 2 implementation plan matches approved Step 1 and task prompt: committed Node + Playwright smoke, `test:canvas:e2e` script, deterministic auth/API mocks, required assertions, screenshot + JSON artifacts.
- Selector plan matches current code: `[data-khanect-canvas-host][data-canvas-status="ready"]`, `Canvas minimap overview`, `Add sticky note`, `Added sticky note.`, `Board menu`, `Templates`, `Library`, `Review`, and collapsed `Canvas inspector placeholder` with `Open`.
- Network mock plan sufficient for standalone `/#/canvas`: exact `/api/auth/csrf/`, `/api/health/`, `/api/auth/session/`, unknown `/api/*` capture.
- Server lifecycle acceptable: spawn Vite on fixed localhost strict port, support `CANVAS_E2E_BASE_URL`, terminate in `finally`.
- Browser dependency/install plan acceptable: add `playwright` devDependency + lockfile only, no browser binaries, clear remediation for missing Chromium.
- Artifact plan satisfies prompt: task artifact dir, screenshot PNG, JSON result, console log, nonzero exit on failed assertion.

## Implementation guardrails

- Fail loudly if minimap object count cannot be parsed; do not pass on text drift.
- Capture both `pageerror` and console `error`; fail on maximum-update-depth text even if app otherwise renders.
- Unknown `/api/*` calls should be included in JSON; if any block canvas readiness or object creation, fail smoke.
- Use visible UI for object creation first; document any smoke-hook fallback in `STATUS.md` if needed.
- Ensure spawned Vite process cleanup works on assertion failure and timeout.
- Keep artifacts under `taskplane-tasks/TP-020-canvas-playwright-e2e-smoke/artifacts/`; do not commit generated screenshots or browser binaries.

## Summary

Step 2 plan ready. Proceed with implementation.
