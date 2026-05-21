# Plan Review: Step 1 — Design replay contract

**Verdict:** Changes required

## Blocking findings

1. **Step 1 contract missing from `STATUS.md`.**
   - `STATUS.md` still only lists unchecked Step 1 boxes.
   - No event states, retry fields, max-attempt/dead-letter rules, reconnect API, replay window, or schema/index decision documented.
   - Plan-review checkpoint cannot pass without actual contract artifact.

2. **Outbox state model not specified enough for durable replay.**
   - Current model has only `published_at`, `attempts`, `last_error`.
   - Plan must define exact states, e.g. `pending`, `published`, `failed`, `dead_letter`.
   - Plan must define `max_attempts`, `next_attempt_at`, `last_attempt_at`, maybe `dead_lettered_at`.
   - Plan must state transition rules and whether unpublished dead-letter rows still count as backlog.

3. **Retry/dead-letter behavior vague.**
   - Need exact max attempts default.
   - Need transient failure behavior: increment attempts, persist sanitized error, schedule next retry.
   - Need terminal behavior: set `dead_letter`, stop dispatcher selection, expose in status.
   - Need manual replay semantics for failed/dead-letter rows, if any.

4. **Atomic dispatch design needs contract.**
   - Current `dispatch_pending_events()` holds DB transaction while sending Channels messages.
   - Step 1 plan must explicitly avoid long transaction around network/Redis send or explain safe locking pattern.
   - Required pattern: claim eligible rows atomically, commit claim, send outside transaction, then atomically mark success/failure if still claimed/eligible.

5. **Reconnect API contract incomplete.**
   - Task asks client can provide last seen event id/timestamp and receive missing event metadata or snapshot guidance.
   - Plan must define endpoint/query params, response shape, ordering, limits, and fallback behavior.
   - Suggested contract: `GET /api/meetings/{id}/snapshot/?last_event_id=<uuid>` or `?since_event_id=<uuid>` returns snapshot plus `events`, `replay_status` (`complete|snapshot_required|cursor_unknown|truncated`) and `latest_event_id`.

6. **Gap detection missing.**
   - UUID primary key not sortable. Current ordering is `created_at` only, with collision risk.
   - Plan must define deterministic cursor/order: `(created_at, id)` cursor, or add monotonic sequence field.
   - If using `last_event_id`, server must look up event, validate same meeting/workspace, then replay events after `(created_at, id)`.
   - If cursor not found or too old/truncated, return snapshot guidance.

7. **Schema/index decision absent.**
   - Existing schema likely insufficient.
   - Plan must document migration fields and indexes, e.g. partial index on `(status, next_attempt_at, created_at)` for retryable events and meeting replay index on workspace/aggregate/payload limits.
   - If no migration chosen, plan must justify how dead-letter, retry scheduling, and status are represented and tested.

## Required before approval

Update `STATUS.md` Step 1 with:

- Outbox state enum and transition table.
- Retry fields/defaults and dead-letter rule.
- Dispatcher selection/query contract.
- Reconnect REST contract, including params, response fields, ordering, limits, idempotency via stable event `id`.
- Gap/truncation behavior requiring REST snapshot as source of truth.
- Schema/index migration decision.
- Tests planned for each contract edge.

## Notes

Current preflight findings are good and accurate. Step 1 just not documented yet. Do not proceed to implementation until contract written and re-reviewed.
