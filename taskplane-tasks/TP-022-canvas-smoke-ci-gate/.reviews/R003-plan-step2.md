# R003 Plan Review — Step 2: Implement workflow

Verdict: APPROVE

Findings:
- Step 2 plan follows approved Step 1 design and task scope.
- Correct app directory/lockfile path planned: run install and scripts from `apps/web` with `npm ci`.
- R001 reliability fix preserved: `npx playwright install --with-deps chromium` before canvas smoke.
- Required command sequence present: `npm run test`, `npm run test:canvas:e2e`, `npm run build`.
- Workflow trigger scope acceptable: `pull_request` and `push` only.
- No secrets, deploy steps, remote pushes, or browser binaries planned.

Implementation guardrails:
- Create `.github/workflows/...yml` if directory absent.
- Prefer `defaults.run.working-directory: apps/web` or explicit `working-directory: apps/web` on every web step.
- Configure `actions/setup-node@v4` cache with `cache-dependency-path: apps/web/package-lock.json`.
- Keep Playwright install after `npm ci`, before smoke.
- Step 3 must still run local validation and YAML parse.

No blockers.
