# Provider failure recovery

Provider runtime state must stay honest for beta demos. `ProviderHealth` is source of truth for STT, LLM, and search readiness. `JobRun` is source of truth for queued/running/succeeded/failed/dead-letter work.

## Observe provider state

Local/API container checks:

```bash
cd apps/api
uv run python manage.py shell -c "from django.db.models import Count; from core.models import ProviderHealth, JobRun; print([{'provider': h.provider, 'status': h.status, 'failure_count': h.failure_count, 'circuit_open_until': h.circuit_open_until, 'has_error': bool(h.last_error)} for h in ProviderHealth.objects.all()]); print(list(JobRun.objects.values('status').order_by('status').annotate(count=Count('id'))))"
```

HTTP status check:

```bash
curl -fsS http://localhost:8000/api/status/ | python -m json.tool
```

Read these fields:

- `providers[]`: per-provider `status`, `failure_count`, `circuit_open`, `circuit_open_until`, `has_error`.
- `readiness.providers.status`: `ok`, `degraded`, or `unknown`.
- `readiness.providers.degraded`: provider names blocking demo confidence.
- `jobs.dead_letter_count` and `readiness.jobs.status`: failed work needing operator review.

## Safe failure tests

Use test suite, not live provider outages, for routine validation:

```bash
cd apps/api
uv run --extra dev pytest core/tests/test_provider_failure_recovery.py
```

Tests mock `FasterWhisperProvider`, `OllamaProvider`, and `SearxngProvider`. They do not require live Redis, Ollama, SearXNG, or VPS service changes.

Do not stop containers, mutate DNS/proxy/firewall, or expose public endpoints without explicit approval.

## Recovery behavior

Expected app behavior:

1. Provider call fails.
2. Task records failed `JobRun`; final attempt becomes `dead_letter`.
3. `ProviderHealth.failure_count` increments.
4. Provider becomes `degraded`; when threshold reached, `down` with `circuit_open_until`.
5. `/api/status/` remains honest: overall `degraded`, provider listed in `readiness.providers.degraded`.
6. Later successful mocked/live call records provider `ok`, clears `failure_count`, clears `last_error`, and closes circuit.

If circuit is open, wait until `circuit_open_until` passes before retrying live work unless approved operator action says otherwise.

## Demo go/no-go

Go:

- `/api/status/` is `ok`, or only accepted/known `unknown` items are documented.
- `readiness.providers.status == ok`.
- `readiness.jobs.dead_letter_count == 0`.
- Release gate shows provider states and no unexpected degraded provider.

No-go:

- Any provider required for demo is `down` or `circuit_open`.
- `readiness.providers.degraded` includes planned demo path provider.
- `JobRun` has new dead letters from STT/LLM/search.
- Operator cannot explain degraded provider state to users.

Degraded demo allowed only when scripted as honest degraded mode and UI/status disclose provider limits.
