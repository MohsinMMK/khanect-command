# TP-027: Celery Queue and Dead-Letter Hardening — Status

**Status:** Ready  
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-22

## Step 0: Preflight

- [ ] Confirm working tree status at task start
- [ ] Inspect Celery config, tasks, JobRun helpers, outbox dispatcher, and worker command
- [ ] Map current async tasks to target queues

## Step 1: Design queue/dead-letter policy

- [ ] Define queue names and routing rules
- [ ] Define retry/backoff/dead-letter behavior by job category
- [ ] Define conservative CPU worker guidance
- [ ] Decide schema/config changes
- [ ] Plan review complete

## Step 2: Implement Celery queue routing

- [ ] Configure Celery routes/queues
- [ ] Route current tasks to correct queues
- [ ] Keep local/test defaults safe

## Step 3: Harden JobRun retry/dead-letter transitions

- [ ] Make JobRun transitions atomic and observable
- [ ] Mark failed vs dead-lettered consistently
- [ ] Preserve outbox events on dispatch failure

## Step 4: Add queue/dead-letter tests

- [ ] Create `test_celery_queue_dead_letter.py`
- [ ] Cover route resolution
- [ ] Cover retry exhaustion to dead-letter
- [ ] Cover outbox failure preserving replay state

## Step 5: Verification

- [ ] Run targeted queue/dead-letter tests
- [ ] Run `cd apps/api && python manage.py check`
- [ ] Run full configured gates when feasible
- [ ] Run `git diff --check`

## Step 6: Delivery

- [ ] Update operations docs if affected
- [ ] Record remaining default-queue tasks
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
