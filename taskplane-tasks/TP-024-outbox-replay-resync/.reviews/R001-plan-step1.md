# R001 Plan Review — Step 1: Design replay contract

Status: APPROVED

## Summary

Plan now satisfies Step 1 contract. Outbox states, retry/dead-letter behavior, atomic claim/finalize model, reconnect snapshot/replay API, schema/index decision, and tests are defined. Clarifications address main race and replay-scope risks.

## Must keep during implementation

- Immediate publish path and batch dispatcher must share same claim/send/finalize helper. No direct send from stale in-memory `OutboxEvent` without conditional claim.
- Channels send must happen outside DB transaction. DB transaction only claims/finalizes rows.
- `attempts` increments only for actual send attempts, including final success. Stale-lock reclaim must not increment or dead-letter.
- REST replay must ignore dispatch status. `failed`/`dead_letter` rows are still valid domain events for snapshot replay.
- Replay serializer must exclude dispatch internals (`status`, locks, errors, attempts).
- `meeting_id` denormalization must be populated on new `emit_event()` writes and backfilled best-effort for legacy rows.
- Unknown/wrong-scope cursor must return full authoritative snapshot with `events=[]`, `replay_status="cursor_unknown"`, and latest cursor.

## Non-blocking clarifications for Step 2/3

- Document whether `OutboxEvent.meeting_id` is plain nullable UUID/string or nullable FK. If FK, choose `on_delete` deliberately so replay/history semantics stay honest.
- Contract currently uses `last_event_id` as only client cursor. Fine, because row lookup provides `(created_at,id)`. If adding `last_event_created_at`, define validation and precedence explicitly.
- Add one test proving artifact/job/research events with `payload.meeting_id` or denormalized `meeting_id` replay without depending on first 50 artifacts.

## Verdict

Proceed to Step 2.
