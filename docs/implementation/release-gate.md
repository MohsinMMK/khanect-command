# MVP Release Gate

## Required Checks

- [x] `docker compose -f infra/docker/compose.local.yml config` passes.
- [x] `docker compose -f infra/docker/compose.prod.yml config` passes with production `.env`.
- [x] API health returns `ok`.
- [x] Database migrations apply cleanly.
- [x] Redis health passes.
- [x] Celery worker starts with concurrency=1.
- [x] Web app loads and can reach `/api/health/`.
- [x] WebSocket reconnect path verified.
- [x] Idempotency duplicate/mismatch behavior verified.
- [x] Outbox events can be replayed.
- [x] Failed jobs show `failed` or `dead_letter` state.
- [x] Backup/restore drill complete.
- [x] VPS RAM stays below budget during smoke test.
- [x] Disk usage remains below 70GB used.

## Latest Evidence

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

## Public Exposure Gate

Public DNS/proxy allowed only after:

1. Private localhost health stable.
2. Logs reviewed.
3. Secrets moved out of repo.
4. Backup path verified.
5. Explicit user approval.
