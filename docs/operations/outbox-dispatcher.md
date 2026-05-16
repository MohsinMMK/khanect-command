# Outbox dispatcher operations

## Purpose

`publish_event_after_commit` remains best-effort immediate bridge for local dashboard responsiveness. Durable source of truth is `core_outboxevent`. Missed or failed immediate publishes stay unpublished and are retried by dispatcher.

## Task and queue

Celery task: `core.dispatch_outbox_events`

Queue: `outbox`

Worker command already includes `outbox` queue in production compose. No public exposure, DNS, proxy, firewall, or port changes required.

Manual invocation examples from API container:

```bash
celery -A config.celery call core.dispatch_outbox_events --kwargs='{"limit":100}'
```

Django shell fallback:

```python
from core.outbox import dispatch_pending_events
dispatch_pending_events(limit=100)
```

## Behavior

Dispatcher selects unpublished `OutboxEvent` rows oldest-first, sends Channels group message `meeting_<meeting_id>`, and records:

- `attempts`: incremented for each send attempt
- `published_at`: set after successful Channels send
- `last_error`: cleared on success, truncated failure text on error

Task return is JSON-safe:

- `attempted`
- `sent`
- `failed`

## Status fields

`/api/status/` includes `outbox`:

- `status`: `ok` or `degraded`
- `unpublished_count`
- `last_error_count`
- `failed_count`
- `oldest_unpublished_age_seconds`
- `degraded_after_seconds`
- `status_limit`

Default settings:

- `OUTBOX_DISPATCH_LIMIT=100`
- `OUTBOX_BACKLOG_DEGRADED_AFTER_SECONDS=60`
- `OUTBOX_STATUS_LIMIT=1000`

`/api/health/` stays lightweight database liveness only.

## Failure recovery

1. Check `/api/status/` outbox section.
2. Confirm worker consumes `outbox` queue.
3. Run `core.dispatch_outbox_events` manually with small limit.
4. If `last_error_count` persists, inspect sanitized application logs and channel layer/Redis health.
5. Retry after Redis/Channels recovery. Task is idempotent for published rows.

## Beta go/no-go

Block beta if:

- `outbox.status` is `degraded`
- `unpublished_count` keeps growing while worker is healthy
- `oldest_unpublished_age_seconds` exceeds `OUTBOX_BACKLOG_DEGRADED_AFTER_SECONDS`
- `last_error_count` or `failed_count` is nonzero after retry

Proceed only when outbox backlog clears or failures have documented risk acceptance.
