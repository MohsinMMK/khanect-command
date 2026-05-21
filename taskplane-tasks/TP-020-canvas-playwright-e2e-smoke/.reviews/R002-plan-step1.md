# Plan Review — Step 1: Deterministic E2E smoke

Verdict: **APPROVE**

## Findings

No blocking findings.

## Review notes

- R001 auth/API gap fixed. Plan now names exact `/api/auth/csrf/`, `/api/health/`, and `/api/auth/session/` responses, with `active_workspace: null` to avoid meeting/settings dependency. Unknown `/api/*` captured in JSON.
- Server lifecycle acceptable. Spawned Vite on `127.0.0.1:5174 --strictPort`, `finally` cleanup, plus `CANVAS_E2E_BASE_URL` fallback handles port conflict/existing server.
- Dependency plan acceptable. `playwright` devDependency only, no committed browsers, missing-browser remediation documented, optional `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` supported.
- Selectors/assertions now deterministic and align with current UI: `/#/canvas`, `[data-khanect-canvas-host][data-canvas-status="ready"]`, toolbar `Add sticky note`, `Canvas minimap overview`, `Added sticky note.`, Board menu tabs, inspector placeholder/Open.
- Flake controls reasonable: fixed `1440x1000` viewport, bounded waits, page-error/max-depth capture, JSON artifact fields.
- Artifact plan satisfies prompt: PNG screenshot, JSON result, console log under task artifacts, nonzero exit on failed assertion.

## Implementation guardrails

- Parse minimap count from accessible text carefully; fail if count cannot be parsed rather than silently accepting object creation.
- Ensure `active_workspace: null` route really reaches standalone canvas before adding extra mocks.
- Keep screenshots/results in task artifact dir, not committed browser assets.

## Summary

Step 1 plan now meets prompt. Proceed to Step 2 implementation.
