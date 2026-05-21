# Code Review — Step 1: Plan deterministic E2E smoke

Verdict: **APPROVE**

## Findings

No blocking findings.

## Notes

- Reviewed `git diff 610805b..HEAD --name-only` and full diff. HEAD changes only Step 1 planning docs plus R001 review artifact.
- Current working tree also has uncommitted `STATUS.md` counter update and `R002-plan-step1.md`; not in baseline..HEAD diff, but read for context.
- Plan now specifies deterministic auth/API mocks enough for `/#/canvas`: `/api/auth/csrf/`, `/api/health/`, `/api/auth/session/` with `authenticated: true` and `active_workspace: null`.
- Server lifecycle, artifact paths, dependency choice, browser-install failure strategy, selectors, and flake controls align with prompt.
- Selector plan matches current UI: `[data-khanect-canvas-host][data-canvas-status="ready"]`, `Add sticky note`, `Canvas minimap overview`, `Board menu`, `Templates`, `Library`, `Review`, and collapsed inspector placeholder.
- `git diff --check` passed for committed and working-tree diffs.

## Implementation guardrails

- Unknown `/api/*` calls should be recorded in JSON and ideally fail smoke if they affect canvas readiness, not silently hide regressions.
- Minimap object count parse should fail loudly if text format changes.
- Missing Chromium remediation should print exact command and exit nonzero; no auto-download in script.

## Summary

Step 1 plan ready. Proceed to Step 2 implementation.
