# Beta operations readiness

**Status:** operator go/no-go checklist for the live `command.khanect.com` beta. Further public exposure changes remain approval-gated.

## Purpose

Use this page with `docs/operations/beta-release-gate.md`, `docs/operations/production-beta-status.md`, and `docs/operations/production-beta-qa-script.md` before beta users or any further public exposure approval packet. `/api/status/` includes private `readiness` signals; release gate prints them for decision evidence.

## Provider readiness docs

Read these provider docs before beta demo or mode change:

- `docs/operations/provider-runtime-mode.md` - default honest-degraded mode, approval gate, and rollback.
- `docs/operations/provider-benchmark.md` - CPU-only benchmark commands and evidence requirements.
- `docs/operations/provider-failure-recovery.md` - `ProviderHealth`, `JobRun`, and `/api/status/` failure/recovery checks.
- `docs/operations/provider-operating-limits.md` - concrete `faster-whisper`, Ollama, SearXNG, queue, and resource limits.
- `docs/operations/demo-readiness.md` - provider mode, go/no-go table, degraded messaging, and approval-gated public exposure reminder.

## Go/no-go table

| Area | Required status for go | Evidence to save | No-go signals |
| --- | --- | --- | --- |
| Database | `/api/status/ readiness.database.status=ok` and release gate `health_status database=ok` | Release gate JSON, `Release gate summary` | `down`, migration errors, DB connection errors |
| Redis | `/api/status/ readiness.redis.status=ok` | Release gate JSON | `down`, broker/channel layer errors |
| Worker | `/api/status/ readiness.worker.status=ok`, `worker_count >= 1`, worker includes `outbox` queue | Release gate JSON, worker command/queue config | `degraded`, zero workers, missing `outbox` queue |
| Providers | `readiness.providers.status=ok` or explicit accepted risk for `unknown` local/free provider (`faster-whisper`, `ollama`, `searxng`, `embedding`, `artifacts`, `agno`) | Provider readiness JSON from `/api/status/` (sanitized; no raw provider errors) | provider `degraded`/`down`, circuit open, unexpected unknown |
| Jobs | `readiness.jobs.status=ok`, `dead_letter_count=0` | Release gate JSON | dead letters, growing queued backlog |
| Outbox | `readiness.outbox.status=ok`, old backlog clears | `/api/status/` outbox fields, optional manual dispatch result | `degraded`, stale unpublished events, `last_error_count > 0` |
| Backup/restore proof | Release gate `backup_restore` PASS from restore drill; status may stay `unknown` because app stores no proof record | Restore drill JSON, dump path, checksum, metadata, temp DB cleanup | skipped proof without risk acceptance, restore/catalog/checksum failure |
| Media retention | `readiness.media_retention.status=ok`; dry-run reviewed; no delete unless backup proof exists | `media_retention` dry-run JSON, settings | missing settings, apply run without backup proof |
| Disk budget | VPS/app host below 70 GB used and enough media headroom | Approved private-host disk check output | disk growth near budget, no retention plan |
| Public exposure | Existing `command.khanect.com` path remains bounded; further public mutations have explicit approval | Approval record, Caddy config check | any DNS/proxy/firewall/TLS/Caddy/public binding change without approval |

## Commands

Run from repo root on approved local/private Compose host:

```bash
python scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml
```

If restore proof already exists and broader smoke must avoid new backup generation, record accepted risk and run:

```bash
python scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml --skip-backup-restore
```

Restore drill only, generated backup retained:

```bash
python scripts/release-gate-smoke.py \
  --compose-file infra/docker/compose.prod.yml \
  --restore-drill-only \
  --backup-dir /opt/khanect/backups/meeting-ai \
  --keep-backup
```

Media retention dry-run:

```bash
cd apps/api
uv run --extra dev python manage.py media_retention --days 30 --batch-size 100
```

Optional status snapshot from API container/Django shell path used by release gate:

```bash
docker compose -f infra/docker/compose.prod.yml exec -T api \
  python manage.py shell -c "import json; from django.test import Client; c=Client(HTTP_HOST='localhost'); print(json.dumps(c.get('/api/status/').json(), indent=2))"
```

Disk budget evidence on approved private host only:

```bash
df -h
```

Do not run VPS, DNS, proxy, firewall, TLS, Caddy route, provider runtime, backup restore, or public binding mutation commands unless explicit approval exists.

## Evidence bundle

Save:

- Git commit hash and compose file.
- Exact command(s) run.
- Full release gate JSON and `Release gate summary`.
- `/api/status/` readiness section.
- Restore drill `backup_restore` JSON, dump path, checksum, metadata, catalog result, row counts, temp DB cleanup.
- `media_retention` dry-run JSON.
- Disk budget output from approved host.
- Any skipped/not-configured field with owner-approved risk acceptance.
- Exact error text for failures.

## Decision rule

Go only when required areas are `ok` or have explicit documented risk acceptance. Backup proof skipped, unresolved growing job/outbox degradation, or missing approval for additional public mutations means no-go for beta expansion.
