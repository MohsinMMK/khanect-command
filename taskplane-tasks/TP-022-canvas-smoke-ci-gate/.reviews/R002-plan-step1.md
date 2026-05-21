# R002 Plan Review — Step 1: Design CI gate

Verdict: APPROVE

Findings:
- Plan matches task scope: new focused workflow, no deploy/secrets, no unrelated app changes.
- `apps/web` npm + lockfile v3 confirmed. `npm ci` from `apps/web` correct.
- No existing `.github/workflows` present. New workflow decision correct.
- R001 fix included: `npx playwright install --with-deps chromium` handles Ubuntu runner system deps, no browser binaries committed.
- Cache plan simple enough: `actions/setup-node@v4` npm cache keyed to `apps/web/package-lock.json`.
- Validation plan acceptable: local YAML parse after generation.

Implementation guardrails:
- Use `defaults.run.working-directory: apps/web` or per-step `working-directory: apps/web` so commands target correct lockfile.
- Use `actions/setup-node@v4` with `cache-dependency-path: apps/web/package-lock.json`.
- Command order should stay: `npm ci` → `npx playwright install --with-deps chromium` → `npm run test` → `npm run test:canvas:e2e` → `npm run build`.
- Keep triggers to `pull_request` and `push`; no secrets, deploy, remote push, or browser cache/binaries.

No blockers.
