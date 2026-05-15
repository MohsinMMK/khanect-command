# MVP Release Gate

## Required Checks

- [ ] `docker compose -f infra/docker/compose.local.yml config` passes.
- [ ] `docker compose -f infra/docker/compose.prod.yml config` passes with production `.env`.
- [ ] API health returns `ok`.
- [ ] Database migrations apply cleanly.
- [ ] Redis health passes.
- [ ] Celery worker starts with concurrency=1.
- [ ] Web app loads and can reach `/api/health/`.
- [ ] WebSocket reconnect path verified.
- [ ] Idempotency duplicate/mismatch behavior verified.
- [ ] Outbox events can be replayed.
- [ ] Failed jobs show `failed` or `dead_letter` state.
- [ ] Backup/restore drill complete.
- [ ] VPS RAM stays below budget during smoke test.
- [ ] Disk usage remains below 70GB used.

## Public Exposure Gate

Public DNS/proxy allowed only after:

1. Private localhost health stable.
2. Logs reviewed.
3. Secrets moved out of repo.
4. Backup path verified.
5. Explicit user approval.
