# Plan Review: Step 3 reconnect resync path

## Verdict

REVISE

## Blocking gaps

1. Step 3 plan too thin. Current bullets do not restate Step 1 replay contract. Implementer could update snapshot events only, while missing required cursor semantics.

2. Need explicit REST snapshot algorithm:
   - Parse `last_event_id` UUID safely.
   - Scope cursor to same workspace + meeting event set.
   - Order replay by `(created_at, id)`.
   - Return events after cursor only.
   - Limit 500.
   - Set `replay_status`, `replay_reason`, `latest_event_id`, `latest_event_created_at`, `replay_limit`, `has_more_events`.
   - For unknown/wrong-scope cursor: return full snapshot, `events=[]`, `replay_status="cursor_unknown"`, latest current cursor.
   - For truncated replay: return first 500 only, `has_more_events=true`, `latest_event_id` = latest included event.

3. Need explicit event queryset helper. Current snapshot repeats meeting event scope inline. Step 3 should factor meeting-scoped outbox query, including new `meeting_id` index path plus legacy fallback `aggregate_type="meeting"`, artifact events, and `payload.meeting_id`. Same helper should drive cursor validation, latest cursor, and replay list to prevent mismatched scopes.

4. Need explicit serializer contract. REST replay events must use stable client-visible shape: `OutboxEventSerializer`/`serialize_event` compatible fields, no dispatch internals (`status`, `attempts`, `last_error`, locks). Stable event UUID is idempotency key.

5. WebSocket reconnect guidance unclear. Plan should define `MeetingConsumer.connect()` response. Minimum: keep notification-only behavior, send `connected` with `meeting_id` and guidance like `snapshot_url` or `resync_required=true`; optionally echo querystring `last_event_id` but do not make WS source of truth.

6. Access-control fix from Step 1 clarifications missing. `MeetingConsumer` currently only permits workspace owner. Step 3 plan must include owner OR `WorkspaceMembership` member parity with REST, plus test.

7. Tests underspecified. Add cases:
   - Valid cursor returns only missed events ordered by `(created_at, id)` and complete status.
   - Unknown/wrong-meeting/wrong-workspace cursor returns snapshot fallback, empty events, latest cursor.
   - >500 events after cursor returns truncated, first 500, `has_more_events=true`, latest included cursor.
   - Dead-letter/failed/unpublished dispatch rows still appear in REST replay if meeting-scoped.
   - WebSocket membership user can connect; non-member rejected.

## Non-blocking notes

- Keep full snapshot authoritative in every response.
- Avoid frontend changes.
- Use existing `OutboxEventSerializer` unless shape must match `serialize_event`; if changed, update tests/docs.

## Required plan update

Expand Step 3 section in `STATUS.md` with above REST algorithm, WS guidance, helper/queryset design, and test matrix. Then plan can pass.
