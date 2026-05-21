# TP-024: Outbox Replay and WebSocket Resync — Status

**Status:** 🟡 In Progress
**Iteration:** 1
**Current Step:** Step 0: Preflight
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-21

## Step 0: Preflight

- [x] Confirm working tree status at task start
- [x] Inspect current outbox/resync implementation
- [x] Identify replay/resync gaps

## Step 1: Design replay contract

- [ ] Define outbox state/retry/dead-letter behavior
- [ ] Define reconnect resync API contract
- [ ] Decide schema/index changes
- [ ] Plan review complete

## Step 2: Implement durable outbox replay

- [ ] Harden atomic dispatch state transitions
- [ ] Add schema/index support if needed
- [ ] Add replay/dead-letter tests

## Step 3: Implement reconnect resync path

- [ ] Add REST/WebSocket resync behavior
- [ ] Ensure stable event IDs and idempotent application
- [ ] Add missed-event and snapshot fallback tests

## Step 4: Verification

- [ ] Run targeted API tests
- [ ] Run `cd apps/api && python manage.py check`
- [ ] Run full configured gates when feasible
- [ ] Run `git diff --check`

## Step 5: Delivery

- [ ] Update docs if affected
- [ ] Record follow-up gaps
- [ ] Create `.DONE`

## Reviews

| Step | Type | Status | Notes |
|------|------|--------|-------|
| Step 1 | Plan | Pending | Plan-review checkpoint |
| Step 4 | Code | Pending | Review whole implementation before delivery |

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-22 | Preflight gaps | `OutboxEvent` only has `published_at`, `attempts`, `last_error`; no explicit pending/failed/dead-letter state, retry scheduling, max-attempt cap, or attempt timestamps. `dispatch_pending_events()` holds DB transaction while sending Channels messages and calls `dispatch_event()` inside same lock. Failures persist `last_error` but failed rows remain same unpublished queue forever. Snapshot returns first 500 matching outbox events ordered ascending, but no `since`/`last_event_id` replay contract, no gap detection, and WebSocket connect only sends `connected`. Stable event UUID exists and serializer preserves it. |

## Blockers

| Date | Blocker | Resolution |
|------|---------|------------|

| 2026-05-21 20:26 | Task started | Runtime V2 lane-runner execution |
| 2026-05-21 20:26 | Step 0 started | Preflight |