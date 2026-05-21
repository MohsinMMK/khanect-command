# R001 Plan Review — Step 1: Design CI gate

Verdict: REQUEST CHANGES

## Findings

### 1. Playwright CI install should include OS deps
Severity: Medium

Plan uses `npx playwright install chromium`. On GitHub-hosted Ubuntu, browser download alone can still fail at launch if system libraries missing. CI gate goal is reliable canvas smoke, so use:

`npx playwright install --with-deps chromium`

No browser binaries committed; deps stay runner-local. If avoiding sudo/system packages is intentional, document runner image assumption and fallback. Current plan likely brittle.

## Good

- `apps/web` npm + lockfile v3 detected correctly.
- `npm ci` from `apps/web` correct.
- New workflow choice correct; no existing `.github/workflows` present.
- No secrets/deploy/remote push in plan.
- Simple setup-node npm cache keyed to `apps/web/package-lock.json` reasonable.
- Ruby YAML parse acceptable as local syntax smoke, if no actionlint/yamllint exists.

## Required revision

Update Step 1 discovery/plan to install Chromium with Playwright system deps, preferably:

1. `cd apps/web`
2. `npm ci`
3. `npx playwright install --with-deps chromium`
4. `npm run test`
5. `npm run test:canvas:e2e`
6. `npm run build`

After that, plan acceptable.
