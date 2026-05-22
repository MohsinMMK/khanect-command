# R001 Plan Review — Step 2 Durable Outbox Replay

Decision: APPROVE WITH GUARDRAILS

Step 1 contract gives enough detail for Step 2. Current code confirms gaps: `OutboxEvent` only has `published_at/attempts/last_error`; dispatcher holds DB transaction while sending Channels; no explicit retry/dead-letter/claim state. Step 2 plan addresses mission.

## Must keep in Step 2 scope

- Add model `TextChoices` or equivalent constants for `pending`, `in_progress`, `published`, `failed`, `dead_letter`. Avoid magic strings spread through tests/status/outbox.
- Migration must be safe for existing rows:
  - existing `published_at IS NOT NULL` -> `published`
  - unpublished rows with `last_error != ''` -> `failed`
  - other unpublished rows -> `pending`
  - `next_attempt_at` usable for eligible existing rows
  - `meeting_id` backfilled best-effort from `aggregate_type='meeting'`, `payload.meeting_id`, or left null only for non-meeting/legacy rows
- Do not send Channels message inside DB transaction. Claim rows in short transaction, commit, send, then finalize with conditional update.
- Direct `publish_event_after_commit()` path must share same claim/send/finalize helper as batch dispatcher. No bypass using stale model instance.
- `attempts` increments only for real send attempts. Stale claim reclaim must not increment or dead-letter by itself.
- Finalize updates must filter by `id`, `status='in_progress'`, and matching `locked_by`; otherwise races can mark another worker claim.
- Success must preserve stable event ID and payload shape. Serializer must not expose dispatch internals (`status`, locks, retry fields, errors).
- Dead-letter rows excluded from automatic dispatch. Dispatch dead-letter means WebSocket delivery terminal only; row remains replayable by REST later.
- Status summary should shift from old `unpublished_count` semantics toward planned counts: `pending_count`, `failed_count`, `in_progress_count`, `dead_letter_count`, `eligible_count`, `oldest_eligible_age_seconds`, `last_error_count`. Keep backward-compatible fields only if existing ops/tests require.

## Tests expected before Step 2 complete

- Success: pending row claimed, sent, marked `published`; `attempts=1`, `published_at` set, `last_error` cleared.
- Transient failure: claimed row sent once, `attempts=1`, status `failed`, retry scheduled, sanitized/truncated error stored.
- Retry: eligible failed row replays with same `id` and same serialized client-visible shape.
- Max attempts: final failed send moves row to `dead_letter`, sets `dead_lettered_at`, excludes from next dispatcher run.
- Stale `in_progress`: old lock reclaimed without incrementing attempts.
- Race/claim guard: already `published`, `dead_letter`, or currently locked row is no-op for immediate dispatch.
- Limit/order: dispatcher claims only eligible rows, oldest first, up to limit.
- Migration/backfill behavior covered enough to catch meeting_id/replay index assumptions.

## Watchouts

- `select_for_update(skip_locked=True)` behavior can vary by test DB. If SQLite used locally, design tests around helper methods or Django transaction behavior so CI remains stable.
- Index name lengths matter in Django/Postgres. Keep explicit names short.
- `max_attempts` default in Step 1 says 5; reliability doc says outbox broadcast 10. Either document MVP override in status/docs or align value now. Do not leave silent mismatch.

Approval stands if guardrails above are followed. Next review should inspect Step 2 code plus tests before Step 3 builds resync on it.
