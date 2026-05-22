# Plan Review: Step 3 reconnect resync path

## Verdict

APPROVE

## Review

Updated Step 3 plan covers prior blockers:

- REST cursor algorithm explicit: UUID parse, same meeting/workspace validation, `(created_at, id)` ordering, after-cursor replay, 500 limit, `cursor_unknown`, `truncated`, `has_more_events`, latest cursor semantics.
- Snapshot remains source of truth. WS stays notification-only.
- Query helper planned to keep cursor validation/latest/replay scope consistent, including `meeting_id` index path plus legacy fallbacks.
- Serializer contract excludes dispatch internals and keeps stable `id` as client idempotency key.
- Failed/dead-letter/unpublished rows included in REST replay, matching Step 1 contract.
- WebSocket connect guidance plus membership access parity included.
- Test matrix covers valid cursor, wrong/unknown cursor, truncation, dispatch-state independence, and WS auth.

## Non-blocking notes

- For no `last_event_id`, avoid misleading `replay_status="complete"` if more than 500 scoped events exist. Either set `has_more_events=true`/`truncated`, or document initial snapshot event list as capped metadata with current latest cursor.
- Legacy artifact fallback depends on snapshot artifact IDs, currently likely capped. Prefer `meeting_id`/`payload.meeting_id` as primary scope; treat artifact-id fallback as best-effort legacy only.

## Required before code completion

- Add tests for no-cursor response metadata if total scoped events exceed replay limit, or document why not needed.
- Keep docs aligned if response contract changes.
