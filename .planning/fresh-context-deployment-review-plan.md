# Implementation Plan

## Goal
Deploy committed code (master `f2d1464`) to `root@194.164.149.3:/opt/khanect/projects/command` via non-destructive sync + rolling Compose updates, while preserving current public safety posture (`/api/status` remains `403`, API/Web remain localhost-bound).

## Tasks
1. **Task 1: Pre-flight local check and source pinning**
   - File: `docs/operations/deployment-runbook.md`
   - Changes: Verify local repo is pinned to committed artifact and clean before shipping.
   - Commands:
     - `git checkout f2d1464`
     - `git status --short`
     - `git rev-parse --short HEAD`
   - Acceptance: local commit hash resolves to `f2d1464`; working tree contains only intentional changes.

2. **Task 2: Baseline remote stack state (read-only, safe)**
   - File: `docs/operations/public-exposure-approval-packet.md`
   - Changes: Capture pre-deploy evidence and confirm no new approval-required public mutations are needed.
   - Commands:
     - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && docker compose -f infra/docker/compose.prod.yml ps'`
     - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && docker compose -f infra/docker/compose.prod.yml config --services'`
   - Acceptance: baseline output captured with existing `api`, `worker`, `db`, `redis`, `web` services visible and manageable.

3. **Task 3: Sync exact commit payload to VPS (non-git target, no `.env` secrets)**
   - File: `AGENTS.md` (rule reference)
   - Changes: Push tracked files for commit `f2d1464` into `/opt/khanect/projects/command` without replacing runtime secrets or deleting remote-only data.
   - Command:
     - `git archive --format=tar f2d1464 | ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && tar -x -f -'
   - Acceptance: `ssh ... 'cd /opt/khanect/projects/command && test -f infra/docker/compose.prod.yml && test -f scripts/release-gate-smoke.py'` succeeds.

4. **Task 4: Optional frontend static bundle refresh (only if frontend changed in this deploy)**
   - File: `docs/operations/public-exposure-approval-packet.md`
   - Changes: Rebuild web assets locally and sync to Caddy static path used by public route.
   - Commands:
     - `cd apps/web && npm install && npm run build`
     - `rsync -avz -e "ssh -i ~/.ssh/codex-hostinger-admin" apps/web/dist/ root@194.164.149.3:/opt/khanect/public/command.khanect.com/dist/`
   - Acceptance: `ssh ... 'test -f /opt/khanect/public/command.khanect.com/dist/index.html'` and public UI check (Task 8) returns HTTP 200.

5. **Task 5: Validate compose definition before rollout**
   - File: `infra/docker/compose.prod.yml`
   - Changes: Run config validation and enforce localhost-only API/Web binding guardrails.
   - Commands:
     - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && docker compose -f infra/docker/compose.prod.yml config >/tmp/khanect-compose-config.txt && grep -q "127.0.0.1:8000:8000" /tmp/khanect-compose-config.txt && grep -q "127.0.0.1:5173:5173" /tmp/khanect-compose-config.txt'`
   - Acceptance: compose config validates; both localhost bindings are present.

6. **Task 6: Rolling service deploy (private API/web only, no `down`, no `prune`, no `--force-recreate`)**
   - File: `infra/docker/compose.prod.yml`
   - Changes: Rebuild and restart only changed app services; keep db/redis/db volumes untouched.
   - Command:
     - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && docker compose -f infra/docker/compose.prod.yml up -d --build --no-deps api worker web'`
   - Acceptance: `docker compose -f infra/docker/compose.prod.yml ps` shows `api`, `worker`, `web`, `db`, `redis` up and running.

7. **Task 7: Private readiness verification (no restore operations)**
   - Files: `scripts/release-gate-smoke.py`, `docs/operations/beta-operations-readiness.md`
   - Changes: Confirm API, status, and readiness checks pass after rollout.
   - Commands:
     - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && docker compose -f infra/docker/compose.prod.yml ps'`
     - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && curl -fsS http://127.0.0.1:8000/api/health/'`
     - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && curl -fsS http://127.0.0.1:8000/api/status/ | python -m json.tool'`
     - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml --skip-backup-restore'`
   - Acceptance: `/api/health/` 200; `/api/status/` JSON parseable and core readiness fields present; release-gate exits 0.

8. **Task 8: Public smoke checks (verifies unchanged public exposure contract)**
   - File: `docs/operations/production-beta-qa-script.md`
   - Changes: Validate external checks still match existing baseline.
   - Commands:
     - `curl -fsS https://command.khanect.com/`
     - `curl -fsS https://command.khanect.com/api/health/`
     - `curl -I https://command.khanect.com/api/status/`
   - Acceptance: homepage `200`; `/api/health/` `200`; `/api/status/` HTTP `403` via Caddy.

9. **Task 9: Post-deploy evidence capture and safe rollback pointer**
   - Files: `docs/operations/production-beta-status.md`, `docs/operations/release-gate.md`
   - Changes: Save command outputs, git hash, and service state for audit; keep rollback ready without destructive action.
   - Commands:
     - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && docker compose -f infra/docker/compose.prod.yml ps'`
     - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'cd /opt/khanect/projects/command && df -h / && docker compose -f infra/docker/compose.prod.yml config --services'`
   - Acceptance: evidence bundle includes timestamp, commit tag (`f2d1464`), service list, disk snapshot, and check outputs.

## Files to Modify
- None (review-only; no code/config changes in this task).

## New Files
- `.planning/fresh-context-deployment-review-plan.md` — execution plan artifact for review.

## Dependencies
- Task 1 before Task 3 (must pin source hash before transfer).
- Task 2 before Task 5/6 (capture remote baseline before touching services).
- Task 3 before Task 5/6 (new files must exist before validation/restart).
- Task 5 before Task 6 (guardrails pass before redeploy).
- Task 6 before Task 7 and Task 8 (services must be up before checks).

## Risks
- **Static serving ambiguity**: Caddy serves `/opt/khanect/public/command.khanect.com/dist`; compose `web` container is Vite dev on localhost. If frontend assets changed, Task 4 is required; otherwise UI may stay stale.
- **Commit mismatch risk**: task requires exact `f2d1464`; if source advances, re-run Task 1 with intended hash.
- **No git metadata on VPS**: `/opt/khanect/projects/command` is copied tree, not checkout; remote `git` checks may fail. rely on local tag/commit record and transfer validation.
- **`release-gate --skip-backup-restore` scope**: avoids restore operations per request but does not produce fresh restore-proof output; record as accepted verification tradeoff.
- **Local Node build tooling**: if frontend rebuild fails (missing deps), run Task 4 only when frontend changed and note skip reason in evidence.
- **`git archive` scope**: only tracked files from `f2d1464` are transferred; untracked files added on VPS are intentionally preserved but should be reviewed if they affect runtime.
