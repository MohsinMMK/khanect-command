# TP-026: Provider Health Circuit Integration — Status

**Status:** Ready  
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-22

## Step 0: Preflight

- [ ] Confirm working tree status at task start
- [ ] Inspect provider health helpers and provider call paths
- [ ] Map provider paths already protected by circuit helpers

## Step 1: Design circuit integration contract

- [ ] Define provider names/types consistently
- [ ] Define thresholds/cooldowns/defaults
- [ ] Define safe status fields
- [ ] Define open-circuit behavior
- [ ] Plan review complete

## Step 2: Integrate circuit checks into providers

- [ ] Add availability checks before expensive operations
- [ ] Record provider success/failure around existing paths
- [ ] Ensure sanitized user/log errors

## Step 3: Surface honest provider status

- [ ] Update status/health output safely
- [ ] Keep public health suitable for uptime checks
- [ ] Document degraded/down interpretation

## Step 4: Add integration tests

- [ ] Create `test_provider_circuit_integration.py`
- [ ] Cover success reset behavior
- [ ] Cover repeated failure circuit open
- [ ] Cover open-circuit short-circuiting
- [ ] Cover sanitized status output

## Step 5: Verification

- [ ] Run targeted provider circuit tests
- [ ] Run `cd apps/api && python manage.py check`
- [ ] Run full configured gates when feasible
- [ ] Run `git diff --check`

## Step 6: Delivery

- [ ] Update docs if affected
- [ ] Record uncovered provider paths
- [ ] Create `.DONE`

## Reviews

| Step | Type | Status | Notes |
|------|------|--------|-------|
| Step 1 | Plan | Pending | Plan-review checkpoint |
| Step 5 | Code | Pending | Review whole implementation before delivery |

## Discoveries

| Date | Item | Notes |
|------|------|-------|

## Blockers

| Date | Blocker | Resolution |
|------|---------|------------|
