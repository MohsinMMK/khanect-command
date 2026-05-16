---
phase: 18-production-operations-readiness
plan: 03
status: implemented
requirements:
  - OPS12-03
  - OPS12-04
---

# 18-03 Summary

## Implemented

- Added durable outbox dispatcher helpers in `apps/api/core/outbox.py`.
- Kept `publish_event_after_commit` as best-effort immediate bridge; it now calls reusable dispatcher after commit.
- Added Celery task `core.dispatch_outbox_events`, routed to `outbox` queue.
- Added `/api/status/` outbox signals: `unpublished_count`, `last_error_count`, `failed_count`, `oldest_unpublished_age_seconds`, status thresholds.
- Added mocked Channels dispatcher/status tests.
- Added operations doc for manual dispatch, status fields, recovery, and beta go/no-go.

## Validation

- PASS: grep acceptance checks for dispatcher, task route, status fields, docs.
- PASS: `cd apps/api && uv run python -m compileall core config`.
- PASS: `cd apps/api && uv run python manage.py check`.
- BLOCKED: `cd apps/api && uv run --extra dev pytest core/tests/test_outbox_dispatcher.py` could not create test DB because local DB host `db` is not resolvable.

Exact blocker:

```text
django.db.utils.OperationalError: failed to resolve host 'db': [Errno 11001] getaddrinfo failed
```

## Notes

- Event payload shape preserved: Channels message remains `{"type": "meeting.event", "payload": serialize_event(event)}`.
- Dispatcher increments `attempts` on success/failure, sets `published_at` on success, truncates `last_error` on failure.
- No public exposure, DNS, proxy, firewall, or Compose port changes.
