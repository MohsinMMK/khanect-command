# Plan Review: Step 2 Implement Workflow Hardening

Verdict: APPROVED

Findings:
- Step 2 plan matches task. Add one failure-only artifact upload step; no deploy/release behavior.
- Artifact paths narrow and deterministic: smoke PNG, result JSON, console log only.
- Existing smoke script already creates artifact dir, result JSON in `finally`, console log at start, screenshot on pass/fail. No script/package change needed.
- `actions/upload-artifact@v4` with `if: failure()` and `retention-days: 7` fits requirements.
- Upload step after build preserves TP-022 command order: web tests → canvas smoke → build. `if: failure()` still runs after earlier failed step because it overrides default success condition.
- Secret/size risk low. Planned paths avoid `.env*`, `node_modules`, browser cache, `dist`, broad task dirs.
- Workflow `defaults.run.working-directory: apps/web` does not affect `uses:` steps; artifact `path` entries must stay repo-relative as planned.

Implementation notes:
- Add upload step after `Build web app`.
- Use explicit name, e.g. `web-canvas-smoke-failure-artifacts`.
- Set `if-no-files-found: warn` or `ignore`; failures before smoke may lack files, and upload step should not create extra CI noise.

No blockers.
