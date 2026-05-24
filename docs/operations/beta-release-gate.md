# Beta Release Gate

**Updated:** 2026-05-16

## Purpose

Use this gate before v1.2 beta demos or any public exposure approval decision. It combines local reproducibility checks with deployed smoke checks.

## Local command

Run from repo root:

```bash
sh scripts/check-local.sh
```

Expected signals:

- `PASS compose config`
- `PASS backend regression tests`
- `PASS frontend install/tests/build`
- `Local check complete: PASS`

If local PostgreSQL/Redis are not available, backend DB tests may fail with environment errors. Start the local Compose stack or run the backend suite in the approved Compose/VPS environment before treating that as an application regression.

## Release gate command

Run against the selected Compose deployment:

```bash
python3 scripts/release-gate-smoke.py --compose-project khanect-command --compose-file infra/docker/compose.prod.yml
```

Useful options:

```bash
python3 scripts/release-gate-smoke.py --compose-project khanect-command --compose-file infra/docker/compose.prod.yml --skip-backup-restore
python3 scripts/release-gate-smoke.py --compose-project khanect-command --compose-file infra/docker/compose.prod.yml --restore-drill-only --restore-drill-from-dump <path>
python3 scripts/release-gate-smoke.py --compose-project khanect-command --compose-file infra/docker/compose.prod.yml --backup-dir <dir> --keep-backup
```

`meeting_dashboard` intentionally waits for the queued Celery artifact job to finish instead of calling the task inline. This matches Celery's official Calling API: `apply_async` sends work to a worker, while direct task calls execute locally and can race the worker in production.

Expected output includes JSON details plus a named summary:

```text
Release gate summary
PASS health_status: ...
PASS auth_workspace: ...
PASS meeting_dashboard: ...
PASS websocket_reconnect: ...
PASS idempotency: ...
PASS failed_job: ...
PASS backup_restore: ...
```

Any `FAIL` row means beta gate is not passed.

## Evidence to save

- Command used.
- Git commit hash or `DEPLOYMENT_PROVENANCE` contents for archive/sync deploys.
- Local `sh scripts/check-local.sh` output.
- Release gate JSON and `Release gate summary` output.
- `meeting_dashboard.data.artifact_final_status`, `job_final_status`, and `job_last_error` if that check fails.
- Backup artifact path/checksum if restore drill generated one.
- Any environment exceptions with exact error text.

## Official-doc rationale checked

- Django test client supports `secure=True`; use it for in-container smoke checks when production HTTPS/proxy settings are enabled. See <https://docs.djangoproject.com/en/5.2/topics/testing/tools/>.
- Django `ALLOWED_HOSTS` protects against hostile `Host` headers; private checks should use public host/proxy headers or Django test client, not bare localhost assumptions. See <https://docs.djangoproject.com/en/5.2/ref/settings/#allowed-hosts>.
- Docker Compose `pull_policy`/image behavior depends on local image state; production evidence must pull/use the pinned MinIO release tag from Compose, not `latest`. See <https://docs.docker.com/reference/compose-file/services/>.
- Caddy should serve the public built frontend from the configured static root and reverse proxy `/api/*` and `/ws/*`; syncing `apps/web/dist/` is required in addition to Compose web container restarts. See <https://caddyserver.com/docs/caddyfile/directives/file_server> and <https://caddyserver.com/docs/caddyfile/directives/reverse_proxy>.
- Celery `apply_async` queues work for workers; release-gate smoke must observe the queued job reaching `succeeded` rather than racing it with an inline task call. See <https://docs.celeryq.dev/en/stable/userguide/calling.html>.

## Public exposure warning

Public exposure remains approval-gated. Do not make DNS, reverse proxy, firewall, TLS, or Compose public binding changes without explicit approval packet acceptance.

Relevant docs:

- `docs/operations/backend-regression-suite.md`
- `docs/operations/frontend-dependency-pin.md`
- `docs/operations/public-exposure-approval.md` if present in current docs/history
