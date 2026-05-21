# TP-024: Outbox Replay and WebSocket Resync — Status

**Status:** Ready  
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-22

## Step 0: Preflight

- [ ] Confirm working tree status at task start
- [ ] Inspect current outbox/resync implementation
- [ ] Identify replay/resync gaps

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

## Blockers

| Date | Blocker | Resolution |
|------|---------|------------|
