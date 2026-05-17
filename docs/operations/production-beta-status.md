# Production Beta Status

Last reconciled: 2026-05-18

## Live Deployment

- Public URL: `https://command.khanect.com/`.
- Public health: `https://command.khanect.com/api/health/`.
- Public status policy: `https://command.khanect.com/api/status/` is blocked by Caddy with HTTP 403.
- VPS: Hostinger `194.164.149.3` (`srv1222580.hstgr.cloud`).
- App path: `/opt/khanect/projects/command`.
- Compose project/file: `khanect-command`, `infra/docker/compose.prod.yml`.
- Static frontend path: `/opt/khanect/public/command.khanect.com/dist`.
- API/web bindings remain localhost-only: `127.0.0.1:8000` and `127.0.0.1:5173`.

## Latest Acceptance Evidence

- Local `master` was clean and synced with `origin/master` after commit `d23ccc0`.
- VPS production env validation passed for `command.khanect.com`.
- Public HTTP checks passed: `/` HTTP 200, `/api/health/` HTTP 200, `/api/status/` HTTP 403.
- Focused backend acceptance tests passed in the API container with test-time SSL redirect disabled.
- Production release gate passed after the HTTPS test-client fix.
- Browser QA passed for login, meeting creation, transcript entry, Agent War Room workflow, approval rejection, refresh persistence, and mobile viewport coverage.

## Honest Readiness Signals

- Providers: `agno` ok; `ollama` degraded; `faster-whisper` and `searxng` unknown unless approved runtime services are enabled and measured.
- Jobs: read-only inspection after the 2026-05-18 release-gate rerun found 17 `artifact.invalid` dead-letter jobs. These are release-gate/smoke failure-path artifacts, not failed live user workflows, but they still keep readiness degraded until acknowledged or cleaned through an approved maintenance path.
- Outbox: read-only inspection on 2026-05-18 found 108 unpublished outbox events and no `last_error` values. The event types are historical smoke/demo artifacts from transcript, artifact, meeting-ended, command, and summary paths. Treat this as historical residue unless the count grows during fresh QA.
- Backup/restore: release gate restore drill can pass, but the app does not store durable backup proof in `/api/status/`; keep evidence files/command output with release records.

## Next Operator Actions

- Keep provider degraded states visible unless Ollama/SearXNG deployment is separately approved.
- Do not delete or mutate historical dead-letter/outbox rows without an explicit maintenance plan and backup.
- Before real beta users, run the public QA script in `docs/operations/production-beta-qa-script.md` and record the status snapshot, dead-letter count, outbox count, and release-gate output.
