# MVP Release Gate

## Required Checks

- [x] `docker compose -f infra/docker/compose.local.yml config` passes.
- [x] `docker compose -f infra/docker/compose.prod.yml config` passes with production `.env`.
- [x] API health returns `ok`.
- [x] Database migrations apply cleanly.
- [x] Redis health passes.
- [x] Celery worker starts with concurrency=1.
- [x] Web app loads and can reach `/api/health/`.
- [ ] WebSocket reconnect path verified.
- [ ] Idempotency duplicate/mismatch behavior verified.
- [x] Outbox events can be replayed.
- [ ] Failed jobs show `failed` or `dead_letter` state.
- [ ] Backup/restore drill complete.
- [x] VPS RAM stays below budget during smoke test.
- [x] Disk usage remains below 70GB used.

## Latest Evidence

2026-05-16 private VPS smoke test:

- API health: `ok`
- Services: api/db/redis healthy; web/worker running
- Workflow: workspace, meeting, transcript segment, context upload/chunk/search, artifact request passed
- Artifact worker: job succeeded, attempts=1, artifact status=`ready`
- Resources: 2.2GiB/7.8GiB RAM used, 37G/96G disk used

## Public Exposure Gate

Public DNS/proxy allowed only after:

1. Private localhost health stable.
2. Logs reviewed.
3. Secrets moved out of repo.
4. Backup path verified.
5. Explicit user approval.
