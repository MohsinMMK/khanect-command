# R001 Plan Review — Step 1: Design replay contract

Verdict: **Changes requested before implementation.** Plan strong base, but contract has ambiguity likely to cause race/replay gaps.

## Must fix

1. **Immediate publish path undefined.** Current `publish_event_after_commit()` calls `dispatch_event(event)` directly, outside dispatcher claim flow. New `in_progress`/`locked_by` contract must state how immediate bridge works: claim same row atomically, or use safe conditional `pending -> published/failed` update. Otherwise dispatcher and on-commit publish can race or status transitions diverge.

2. **REST replay event filter must be explicit.** Reconnect should replay committed DB events for meeting scope regardless of `published_at`/dispatch `status`; failed WS delivery is exact case REST replay must heal. Dead-letter likely means “dispatch terminal”, not “domain event invalid”. Contract should say whether `dead_letter` rows remain in snapshot/replay events.

3. **Cursor fallback semantics too vague.** `cursor_unknown` says “events after fallback omitted or capped”. Pick one deterministic response. Recommended: return full snapshot, `events=[]`, `replay_status="cursor_unknown"`, `latest_event_id` = current latest meeting event, client trusts snapshot then resumes from latest cursor.

4. **Truncation cursor guidance needs precision.** If more than 500 events after cursor, define `latest_event_id` meaning. Options:
   - latest included event, client can request again with that cursor until complete; or
   - latest meeting event, client must trust snapshot and skip event replay window.
   Current text mixes “refresh snapshot” with “advance to latest included event”. Make one behavior testable.

5. **Attempts semantics unclear.** Draft says failures increment `attempts`; current docs say attempts increment for each send attempt, success included. Define exact meaning and update tests/docs accordingly.

6. **Schema/index plan may not support meeting replay well.** Current meeting event scope is `aggregate_type/aggregate_id OR payload__meeting_id OR artifact_ids`. Proposed `(workspace, created_at, id)` helps ordering but not meeting filtering, especially JSON payload filter. Either document MVP scan tradeoff, or add denormalized `meeting_id` on `OutboxEvent` with index `(workspace, meeting_id, created_at, id)`.

## Should fix

- Define stale `in_progress` recovery exactly: when lock timeout expires, does reclaim increment attempts, set `last_error`, or only clear lock and retry? Avoid dead-lettering rows because worker died after successful send but before DB update.
- Include outbox status/ops contract changes: `pending_count`, `failed_count`, `in_progress_count`, `dead_letter_count`, `oldest_eligible_age_seconds`, maybe `oldest_dead_letter_at`.
- Add serializer/API shape for replay metadata with field names and types. Existing `OutboxEventSerializer` omits new status fields; likely fine, but contract should say event replay payload stays stable and excludes dispatch internals.
- Align WebSocket access with REST workspace membership. Current consumer only allows workspace owner. Not core to replay, but reconnect path via WS may stay broken for members unless addressed or deferred.

## Good

- Keeps DB snapshot source of truth and WS notification-only.
- Adds explicit `pending/failed/dead_letter` model and retry schedule.
- Moves Channels send outside DB transaction after short claim transaction.
- Uses stable event UUID and deterministic `(created_at, id)` ordering.
- Avoids public replay mutation endpoint for MVP.

## Required STATUS.md update before Step 2

Add clarified contract covering six must-fix points above, especially immediate publish race behavior and REST replay behavior for failed/dead-letter dispatch rows.
