# MVP Release Gate

## Required Checks

- [x] `docker compose -f infra/docker/compose.local.yml config` passes.
- [x] `docker compose -f infra/docker/compose.prod.yml config` passes with production `.env`.
- [x] API liveness `/api/health/` returns `ok` when database works.
- [x] API readiness/status `/api/status/` reports database, Redis, worker, providers, and job counts.
- [x] Database migrations apply cleanly.
- [x] Redis health passes.
- [x] Celery worker starts with concurrency=1.
- [x] Web app loads and can reach `/api/health/`.
- [x] WebSocket reconnect path verified.
- [x] Idempotency duplicate/mismatch behavior verified.
- [x] Outbox events can be replayed.
- [x] Failed jobs show `failed` or `dead_letter` state.
- [x] Backup/restore drill complete.
- [x] VPS DB backup script and systemd timer docs exist.
- [x] Production security checklist and env validator exist.
- [x] VPS RAM stays below budget during smoke test.
- [x] Disk usage remains below 70GB used.

## Health vs Status

- `/api/health/` is lightweight liveness for Docker healthchecks. It checks database only and returns HTTP 503 only when DB is unavailable.
- `/api/status/` is operator readiness/status. It reports database, Redis, Celery worker, provider health rows, and job counts. It returns HTTP 503 for core dependency down (`database` or `redis`), but returns HTTP 200 with `status: degraded` for worker/provider/dead-letter issues so containers do not flap during provider incidents.
- Provider status is based on persisted `ProviderHealth`; status endpoint never calls Ollama, SearXNG, or faster-whisper inference.

## Latest Evidence

2026-05-18 production beta acceptance:

- Public URL: `https://command.khanect.com/` HTTP 200.
- Public health: `/api/health/` HTTP 200.
- Public status: `/api/status/` HTTP 403.
- Production env validator passed for `command.khanect.com`.
- Release-gate smoke passed against production Compose after HTTPS test-client fix.
- Browser QA passed for login, meeting creation, transcript entry, Agent War Room workflow, approval rejection, refresh persistence, and mobile viewport.
- Readiness caveats remained honest: provider degraded/unknown states, historical `artifact.invalid` dead letters, unpublished historical outbox rows, and backup proof recorded as release evidence rather than an app status row.

2026-05-16 private VPS smoke test:

- API health: `ok`
- Services: api/db/redis healthy; web/worker running
- Workflow: workspace, meeting, transcript segment, context upload/chunk/search, artifact request passed
- Artifact worker: job succeeded, attempts=1, artifact status=`ready`
- Release-gate smoke script passed locally and on VPS: WebSocket reconnect, idempotency mismatch=409, failed artifact job `dead_letter`, pg_dump/restore into temporary DB
- Phase 11 local smoke passed: anonymous private API denied, login/logout works, workspace create/switch works, meeting write uses active workspace, unauthorized workspace switch returns 404
- Phase 12 local smoke passed: meeting create/idempotent replay/snapshot/end, two unique transcript segments after snapshot resync, artifact/job snapshot visibility, and ended-meeting transcript rejection
- Phase 13 foundation local smoke passed after API/worker rebuild: provider circuit tests, shared job lifecycle tests, named Celery queue routing, `channels_redis` import, frontend build, reducer smoke, and full release-gate smoke.
- Phase 13 audio path local smoke passed after API/worker rebuild: audio chunk upload validation, raw audio storage before STT, `stt` queue task routing, mocked faster-whisper success/failure paths, `faster_whisper`/`ctranslate2` imports, frontend build, reducer smoke, and full release-gate smoke.
- Phase 13 Ollama/SearXNG local smoke passed after API/worker rebuild: bounded non-streaming Ollama client tests, source-aware SearXNG adapter tests, meeting-scoped async `generate` and `research` job endpoints, `llm`/`research` queue task routing, provider health success/failure paths, frontend build, reducer smoke, and full release-gate smoke.
- Resources: 2.2GiB/7.8GiB RAM used, 37G/96G disk used

## Backup Automation Note

Recurring VPS backup script/timer docs are in `docs/operations/vps-backups.md`. Release gate restore drill is non-destructive: it restores into a unique `meeting_ai_restore_gate_*` temporary database, validates restored tables, and drops the temp DB by default.

Default full gate creates app smoke data in the target DB, then creates a temporary host backup artifact with `scripts/vps-backup.sh --no-prune`, verifies checksum/metadata/catalog, restores it into a temp DB, and cleans up generated files:

```bash
python scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml
```

To run only the non-destructive restore drill against a retained VPS backup artifact:

```bash
python scripts/release-gate-smoke.py \
  --compose-file infra/docker/compose.prod.yml \
  --restore-drill-only \
  --restore-drill-from-dump /opt/khanect/backups/meeting-ai/meeting-ai-db-YYYYmmdd-HHMMSS-PID.dump
```

Production restore remains approval-gated and is not part of release-gate smoke.

## Public Exposure Gate

Plan: `docs/operations/public-exposure-plan.md`.

Public DNS/proxy/firewall changes allowed only after:

1. Private localhost health stable.
2. Logs reviewed.
3. Secrets moved out of repo.
4. Backup path verified and restore drill current.
5. Production security checklist complete: `docs/operations/production-security-checklist.md`.
6. Production env validator passes in API container: `python manage.py validate_production_env --strict --domain <app-domain>`.
7. Reverse proxy/domain/TLS rollback plan reviewed.
8. Public exposure approval packet completed: `docs/operations/public-exposure-approval-packet.md`.
9. Explicit user approval recorded in the packet.

Current API/web Compose bindings must remain localhost-only until approved.
