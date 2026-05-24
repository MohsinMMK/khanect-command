# Current Goal

Get production release-gate evidence back to green for `command.khanect.com` without hiding deployment drift.

## Done in repo

- `scripts/release-gate-smoke.py` no longer races Celery worker during `meeting_dashboard`; it waits for queued artifact job to reach `succeeded`/artifact `ready` and reports final job error details on failure.
- `docs/operations/deployment-runbook.md` now records copied-working-tree deploy reality, provenance requirement, Caddy static frontend sync path, proxy-aware private checks, and pinned MinIO runtime requirement.
- `docs/operations/beta-release-gate.md` now documents official-doc rationale and evidence fields for release-gate failures.
- Public contract rechecked: `/` = 200, `/api/health/` = 200, `/api/status/` = 403.
- VPS pending migration `core.0015_contextchunk_meeting_contextchunk_source_id_and_more` applied successfully.
- Patched release gate passed on VPS with `--skip-backup-restore`.
- MinIO drift fixed after correcting invalid repo pin to available official image `minio/minio:RELEASE.2025-09-07T16-13-09Z` and rolling VPS container.
- Patched repo files deployed to `/opt/khanect/projects/command`; API/worker rebuilt; migration persisted in rebuilt API image.
- Full production release gate passed with restore drill: `backup_restore.restored=true`, `sha_verified=true`, `metadata_verified=true`, `catalog_verified=true`, `migration_count=33`.
- Caddy static frontend synced from `apps/web/dist/` to `/opt/khanect/public/command.khanect.com/dist`; diff count `0`; public root still HTTP 200.

## Remaining VPS TODOs

None for this concern set. Preserve release evidence with deployment notes.

## Release evidence

- Command: `python3 scripts/release-gate-smoke.py --compose-project khanect-command --compose-file infra/docker/compose.prod.yml`
- `DEPLOYMENT_PROVENANCE`: `source_commit=archive-sync; deployed_at=2026-05-24T20:25:52+00:00; notes=patched release-gate, contextchunk migration atomic false, minio pin 2025-09-07`
- Release gate summary: all PASS; `backup_restore: restored=True catalog=True`.
- Public checks: `/` = 200, `/api/health/` = 200, `/api/status/` = 403.
- Runtime: API healthy, MinIO healthy on `minio/minio:RELEASE.2025-09-07T16-13-09Z`.

## Official docs checked

- Django test client `secure=True`: <https://docs.djangoproject.com/en/5.2/topics/testing/tools/>
- Django `ALLOWED_HOSTS`: <https://docs.djangoproject.com/en/5.2/ref/settings/#allowed-hosts>
- Docker Compose service image / pull behavior: <https://docs.docker.com/reference/compose-file/services/>
- Caddy `file_server`: <https://caddyserver.com/docs/caddyfile/directives/file_server>
- Caddy `reverse_proxy`: <https://caddyserver.com/docs/caddyfile/directives/reverse_proxy>
- Celery Calling API: <https://docs.celeryq.dev/en/stable/userguide/calling.html>
