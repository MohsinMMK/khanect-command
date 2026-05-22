# TP-025: Idempotency Coverage Hardening — Status

**Status:** Ready  
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-22

## Step 0: Preflight

- [ ] Confirm working tree status at task start
- [ ] Inspect existing idempotency implementation
- [ ] Map required write path coverage

## Step 1: Design idempotency contract

- [ ] Define key sources for required paths
- [ ] Define scope rules
- [ ] Define replay/conflict/in-progress semantics
- [ ] Decide schema/index changes
- [ ] Plan review complete

## Step 2: Implement backend idempotency enforcement

- [ ] Enforce idempotency on required writes
- [ ] Ensure duplicate async job creation returns existing job/result
- [ ] Add transaction boundaries around key + write + outbox where applicable

## Step 3: Add coverage tests

- [ ] Create `test_idempotency_coverage.py`
- [ ] Cover duplicate command submission
- [ ] Cover duplicate audio/transcript chunk submission where implemented
- [ ] Cover duplicate artifact/job creation
- [ ] Cover incompatible payload/scope conflict

## Step 4: Verification

- [ ] Run targeted idempotency tests
- [ ] Run `cd apps/api && python manage.py check`
- [ ] Run full configured gates when feasible
- [ ] Run `git diff --check`

## Step 5: Delivery

- [ ] Update docs if affected
- [ ] Record remaining non-idempotent paths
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
