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

Dispatcher claims eligible `OutboxEvent` rows oldest-first, commits claim, sends Channels group message `meeting_<meeting_id>` outside DB transaction, then finalizes by claimed row token.

States:

- `pending`: new or ready event eligible when `next_attempt_at` is empty/due
- `in_progress`: claimed by dispatcher/immediate bridge via `locked_at` + `locked_by`
- `failed`: transient send failure, retried after `next_attempt_at`
- `published`: Channels send succeeded; `published_at` set
- `dead_letter`: terminal after `max_attempts`; excluded from automatic dispatch

Tracked fields:

- `attempts`: actual Channels send attempts, including successful final attempt
- `next_attempt_at`: retry backoff for failed events
- `last_attempt_at`: time send was attempted
- `locked_at` / `locked_by`: short-lived claim metadata; stale locks can be reclaimed
- `published_at`: set after successful Channels send
- `dead_lettered_at`: set when max attempts reached
- `last_error`: cleared on success, truncated failure text on error

Task return is JSON-safe:

- `attempted`
- `sent`
- `failed`
- `dead_lettered`

## Status fields

`/api/status/` includes `outbox`:

- `status`: `ok` or `degraded`
- `unpublished_count`
- `pending_count`
- `failed_count`
- `in_progress_count`
- `dead_letter_count`
- `eligible_count`
- `last_error_count`
- `oldest_unpublished_age_seconds`
- `oldest_eligible_age_seconds`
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
5. Retry after Redis/Channels recovery. Task is idempotent for published rows and client-visible event identity stays stable by `OutboxEvent.id`.
6. Dead-letter rows require manual ops intervention in MVP: inspect root cause, then reset row to `pending`, clear `dead_lettered_at`/`last_error`, and set a future/empty `next_attempt_at` only when safe to replay.

## Beta go/no-go

Block beta if:

- `outbox.status` is `degraded`
- `unpublished_count` keeps growing while worker is healthy
- `oldest_eligible_age_seconds` exceeds `OUTBOX_BACKLOG_DEGRADED_AFTER_SECONDS`
- `last_error_count`, `failed_count`, or `dead_letter_count` is nonzero after retry

Proceed only when outbox backlog clears or failures have documented risk acceptance.
