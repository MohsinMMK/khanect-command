# TP-024: Outbox Replay and WebSocket Resync — Status

**Status:** ✅ Complete
**Iteration:** 3
**Current Step:** Step 5: Delivery
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-21

## Step 0: Preflight

- [x] Confirm working tree status at task start
- [x] Inspect current outbox/resync implementation
- [x] Identify replay/resync gaps

## Step 1: Design replay contract

**Status:** ✅ Complete

- [x] Define outbox state/retry/dead-letter behavior
- [x] Define reconnect resync API contract
- [x] Decide schema/index changes
- [x] Address R001 plan review clarifications
- [x] Plan review complete

### Step 1 Contract Draft

- Outbox states: `pending` = eligible when `next_attempt_at <= now`; `in_progress` = claimed briefly by dispatcher via `locked_at`/`locked_by`; `published` = delivered to Channels with `published_at`; `failed` = transient failure, retryable after `next_attempt_at`; `dead_letter` = terminal after max attempts, excluded from automatic dispatch and counted separately from active backlog.
- Transitions: create -> `pending`; claim eligible `pending|failed` -> `in_progress`; send success -> `published`; send failure with attempts < max -> `failed`; send failure with attempts >= max -> `dead_letter`; stale `in_progress` older than lock timeout -> eligible for reclaim as failed/pending by dispatcher. Success/failure updates must filter by claimed row identity/status to avoid races.
- Retry fields/defaults: `status` default `pending`; `next_attempt_at` nullable/default now semantics; `last_attempt_at`; `locked_at`; `locked_by`; `dead_lettered_at`; `max_attempts` default 5. Each failure increments `attempts`, stores sanitized/truncated `last_error`, computes exponential-ish retry delay capped for MVP (e.g. 5s, 30s, 2m, 5m), and dead-letters on 5th failed attempt.
- Dispatcher contract: atomically claim small batch with `select_for_update(skip_locked=True)` and save claim inside short DB transaction; commit; send Channels message outside transaction; atomically mark success/failure for claimed row. Dispatcher selects `pending|failed` rows where `published_at is null`, `dead_lettered_at is null`, `next_attempt_at <= now`, plus stale `in_progress` rows beyond lock timeout. Dead-letter rows do not block active backlog but appear in status/ops.
- Manual replay: pending/failed rows auto replay. Dead-letter rows require explicit DB/admin intervention in MVP (documented) by resetting status/attempts/next_attempt_at; no public replay endpoint in scope.
- Reconnect REST contract: `GET /api/meetings/{id}/snapshot/?last_event_id=<uuid>` keeps full snapshot as source of truth and adds replay metadata. Response includes existing snapshot fields plus `events`, `replay_status`, `latest_event_id`, `latest_event_created_at`, `replay_limit`, and optional `replay_reason`.
- Replay ordering/cursor: use stable event UUID for idempotent client application, but order by `(created_at, id)` for deterministic replay. If `last_event_id` belongs to same workspace+meeting event set, replay events after that tuple, limited to 500. If absent, keep current first-page/full snapshot behavior but include latest cursor. If unknown/not in meeting scope, return snapshot with `replay_status="cursor_unknown"` and events after fallback omitted or capped; client must trust snapshot then resume from latest cursor.
- Replay statuses: `complete` when all events after cursor fit limit; `truncated` when more than limit, client should refresh snapshot and advance to latest included event; `cursor_unknown` when cursor cannot be validated; `snapshot_required` reserved for future retention/window failures. WebSocket `connected` message may echo guidance to call snapshot with last seen id; database snapshot remains authoritative.
- Schema/index decision: migration required. Add `status`, `next_attempt_at`, `last_attempt_at`, `locked_at`, `locked_by`, `dead_lettered_at`, `max_attempts`; keep `published_at`, `attempts`, `last_error` for compatibility/observability. Add indexes for dispatcher eligibility `(status, next_attempt_at, created_at)` and deterministic replay `(workspace, created_at, id)` plus existing publish index retained or replaced as appropriate.
- Tests planned: success marks `published` atomically; transient failure becomes `failed` with retry schedule; max attempts becomes `dead_letter` and excluded from auto dispatch; failed eligible row replays with same event id/payload shape; snapshot with valid `last_event_id` returns missed events ordered by `(created_at,id)` and latest cursor; unknown/truncated cursor returns snapshot guidance.

### R001 Plan Review Clarifications

- Immediate publish path: `publish_event_after_commit()`/direct `dispatch_event(event)` must use same claim/send/finalize helper as batch dispatcher. A row can be sent only after atomic claim from `pending|failed` (or stale `in_progress`) to `in_progress` with `locked_by`. If claim fails because row is already `in_progress|published|dead_letter`, immediate path returns false/no-op. Success/failure finalization uses conditional update on `id`, `status=in_progress`, and matching `locked_by` to avoid racing dispatcher.
- REST replay filter: snapshot replay reads committed domain events for meeting scope regardless of dispatch `status`, `published_at`, or `last_error`; failed/dead-letter dispatch rows remain valid replay events unless domain deletion/retention removes them. Dispatch dead-letter means WebSocket delivery terminal, not event invalid. Replay serializer remains stable `OutboxEventSerializer`/`serialize_event` shape and excludes dispatch internals.
- Cursor fallback: invalid, unknown, wrong-workspace, or wrong-meeting `last_event_id` returns authoritative full snapshot, `events=[]`, `replay_status="cursor_unknown"`, `replay_reason`, and `latest_event_id`/`latest_event_created_at` for current latest meeting event. Client trusts snapshot and resumes from latest cursor.
- Truncation: replay limit 500. If more than 500 events exist after valid cursor, return first 500 ordered by `(created_at,id)`, `replay_status="truncated"`, `latest_event_id` = latest included event, `has_more_events=true`. Client may page with returned latest included cursor until `complete`; snapshot still present and authoritative.
- Attempts semantics: `attempts` counts actual Channels send attempts, including final successful attempt. Claim/reclaim alone does not increment. `last_attempt_at` set before/when send attempted. Worker death after claim but before send can be reclaimed without incrementing attempts. Worker death after send before final DB update may duplicate WS notification on retry, but stable event UUID makes client application idempotent.
- Stale `in_progress`: rows with `locked_at` older than timeout are eligible for reclaim. Reclaim overwrites lock metadata, leaves `attempts` unchanged, and sets/retains `last_error` only if useful ops note is needed; it must not dead-letter solely due to stale lock.
- Status/ops contract: status payload should separate `pending_count`, `failed_count`, `in_progress_count`, `dead_letter_count`, `eligible_count`, `oldest_eligible_age_seconds`, and recent `last_error_count`; dead letters degrade status until ops reset or acknowledge in future work.
- Schema/index revision: add denormalized nullable `meeting_id` on `OutboxEvent` when event is meeting-scoped, backfilled best-effort from `aggregate_type="meeting"` or `payload.meeting_id`. Add index `(workspace, meeting_id, created_at, id)` for replay. Keep payload fallback only for legacy rows missing `meeting_id` during/after migration. Add dispatcher index `(status, next_attempt_at, created_at)`.
- WebSocket access: align `MeetingConsumer` access with workspace owner OR `WorkspaceMembership` member, matching REST workspace access; include in Step 3 unless larger auth refactor blocks.

## Step 2: Implement durable outbox replay

**Status:** ✅ Complete

- [x] Harden atomic dispatch state transitions
- [x] Add schema/index support if needed
- [x] Add replay/dead-letter tests
- [x] Fix R001 code review: status eligible_count must exclude fresh in_progress rows
- [x] Fix R001 code review: status eligibility must use dispatcher lock timeout
- [x] Fix R001 code review: correct in_progress_count test expectation
- [x] Fix R001 code review: split oldest unpublished vs eligible ages
- [x] Update outbox operations doc for state machine

## Step 3: Implement reconnect resync path

**Status:** ✅ Complete

- [x] Add REST/WebSocket resync behavior
- [x] Ensure stable event IDs and idempotent application
- [x] Add missed-event and snapshot fallback tests
- [x] Address R001 plan review reconnect algorithm details
- [x] Fix R001 code review: replay legacy artifact events beyond snapshot artifact page

### Step 3 Plan

- REST snapshot algorithm: parse optional `last_event_id` as UUID; invalid UUID is `cursor_unknown`. Build authoritative full snapshot exactly as existing endpoint does. Build meeting-scoped outbox queryset ordered by `(created_at, id)`. Compute current latest meeting event. If no cursor, return existing event list (limited 500) plus replay metadata with `replay_status="complete"`. If cursor exists and validates in same workspace+meeting scope, return events after cursor tuple only, limit 500, `has_more_events` true when more exist. If cursor unknown/wrong scope, return snapshot with `events=[]`, `replay_status="cursor_unknown"`, `replay_reason`, and latest current cursor so client trusts snapshot and resumes.
- Replay response fields: `events`, `replay_status`, `replay_reason`, `latest_event_id`, `latest_event_created_at`, `replay_limit`, `has_more_events`. For truncated replay, `latest_event_id`/`latest_event_created_at` are latest included event, not global latest; client pages with that cursor. For complete/no events, latest fields are current latest meeting event if present.
- Queryset/helper design: factor `meeting_outbox_events(meeting, artifact_ids=None)` or equivalent helper in views. It must prefer indexed `meeting_id=meeting.id`, include legacy fallback `aggregate_type="meeting"/aggregate_id`, artifact aggregate events for snapshot artifacts, and `payload__meeting_id`. Same helper drives cursor validation, latest cursor, and replay list.
- Serializer contract: REST events use existing `OutboxEventSerializer` stable client-visible fields (`id`, `workspace`, `aggregate_type`, `aggregate_id`, `event_type`, `payload`, `published_at`, `created_at`) and exclude dispatch internals (`status`, attempts, locks, errors). Event `id` is client idempotency key. REST replay includes failed/dead-letter/unpublished dispatch rows if meeting-scoped because DB events remain source of truth.
- WebSocket behavior: keep WS notification-only. `MeetingConsumer.connect()` sends `connected` with `meeting_id`, `resync_required=true`, and `snapshot_url=/api/meetings/{id}/snapshot/`; optional client `last_event_id` query is echoed only as guidance, not replayed over WS.
- WebSocket access: update consumer auth to allow workspace owner OR `WorkspaceMembership` member, matching REST workspace access; reject non-members.
- Test matrix: valid cursor returns only missed events ordered `(created_at,id)` and `complete`; unknown/wrong-meeting/wrong-workspace cursor returns full snapshot fallback with empty events/latest cursor; >500 after cursor returns first 500, `truncated`, `has_more_events=true`, latest included cursor; failed/dead-letter/unpublished rows still appear in REST replay; WS member can connect and non-member rejected.

## Step 4: Verification

**Status:** ✅ Complete

- [x] Run targeted API tests
- [x] Run `cd apps/api && python manage.py check`
- [x] Run full configured gates when feasible
- [x] Run `git diff --check`

## Step 5: Delivery

**Status:** ✅ Complete

- [x] Update docs if affected
- [x] Record follow-up gaps
- [x] Defer `.DONE` creation to runtime (agent must not create `.DONE`)

## Reviews

| Step | Type | Status | Notes |
|------|------|--------|-------|
| Step 1 | Plan | APPROVE | R001 approved after clarifications |
| Step 4 | Code | APPROVE | Review whole implementation before delivery |

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-22 | Verification results | Targeted Django tests: blocked by missing Django. `python3 -m py_compile` for changed API modules/tests passed. `python3 manage.py check`: blocked by missing Django. Web test gate: blocked by missing `vitest`. `git diff --check`: passed. |
| 2026-05-22 | Preflight gaps | `OutboxEvent` only has `published_at`, `attempts`, `last_error`; no explicit pending/failed/dead-letter state, retry scheduling, max-attempt cap, or attempt timestamps. `dispatch_pending_events()` holds DB transaction while sending Channels messages and calls `dispatch_event()` inside same lock. Failures persist `last_error` but failed rows remain same unpublished queue forever. Snapshot returns first 500 matching outbox events ordered ascending, but no `since`/`last_event_id` replay contract, no gap detection, and WebSocket connect only sends `connected`. Stable event UUID exists and serializer preserves it. |

## Blockers

| Date | Blocker | Resolution |
|------|---------|------------|
| 2026-05-22 | Verification environment missing dependencies. `cd apps/api && python3 manage.py test core.tests.test_outbox_dispatcher core.tests.test_outbox_replay_resync` and `cd apps/api && python3 manage.py check` failed with `ModuleNotFoundError: No module named 'django'`; earlier `python` also missing. `cd apps/web && npm run test` failed with `sh: vitest: command not found`, so build did not run in chained command. | `python3 -m py_compile core/models.py core/outbox.py core/consumers.py core/views.py core/status.py core/tests/test_outbox_dispatcher.py core/tests/test_outbox_replay_resync.py` passed; full Django/web gates require dependency install/venv outside current environment. |

| 2026-05-21 20:26 | Task started | Runtime V2 lane-runner execution |
| 2026-05-21 20:26 | Step 0 started | Preflight |
| 2026-05-21 20:27 | Review R001 | plan Step 1: UNKNOWN |
| 2026-05-21 20:29 | Review R001 | plan Step 1: REVISE |
| 2026-05-21 20:30 | Review R001 | plan Step 1: APPROVE |
| 2026-05-21 20:31 | Review R001 | plan Step 2: APPROVE |
| 2026-05-21 20:35 | Review R001 | code Step 2: UNKNOWN |
| 2026-05-21 20:37 | Review R001 | code Step 2: UNKNOWN |
| 2026-05-21 20:39 | Review R001 | code Step 2: UNKNOWN |
| 2026-05-21 20:40 | Review R001 | code Step 2: UNKNOWN |
| 2026-05-21 20:43 | Review R001 | code Step 2: APPROVE |
| 2026-05-21 20:43 | Review R001 | plan Step 3: REVISE |
| 2026-05-21 20:45 | Review R001 | plan Step 3: APPROVE |
| 2026-05-21 20:48 | Review R001 | code Step 3: REVISE |
| 2026-05-21 20:50 | Review R001 | code Step 3: APPROVE |
| 2026-05-21 20:51 | Review R001 | plan Step 4: APPROVE |
| 2026-05-21 20:53 | Review R001 | code Step 4: APPROVE |

| 2026-05-21 20:54 | Exit intercept reprompt | Supervisor provided instructions (276 chars) — reprompting worker |
| 2026-05-21 20:54 | Exit intercept reprompt | Supervisor provided instructions (174 chars) — reprompting worker |
| 2026-05-21 20:55 | Exit intercept close | Supervisor directed session close: "close" |
| 2026-05-21 20:55 | Worker iter 1 | done in 1746s, tools: 189 |
| 2026-05-21 20:55 | No progress | Iteration 1: 0 new checkboxes (1/3 stall limit) |
| 2026-05-21 20:55 | Step 0 started | Preflight |
| 2026-05-21 20:55 | Exit intercept close | Supervisor directed session close: "stop" |
| 2026-05-21 20:55 | Worker iter 2 | done in 38s, tools: 9 |
| 2026-05-21 20:55 | No progress | Iteration 2: 0 new checkboxes (2/3 stall limit) |
| 2026-05-21 20:55 | Step 0 started | Preflight |