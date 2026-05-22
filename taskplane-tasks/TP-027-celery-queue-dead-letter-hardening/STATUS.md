# TP-027: Celery Queue and Dead-Letter Hardening — Status

**Status:** 🟡 In Progress
**Iteration:** 1
**Current Step:** Step 0: Preflight
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-22

## Step 0: Preflight

- [x] Confirm working tree status at task start
- [x] Inspect Celery config, tasks, JobRun helpers, outbox dispatcher, and worker command
- [x] Map current async tasks to target queues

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
| 2026-05-22 | Preflight task-to-queue matrix | `core.transcribe_audio_chunk` → `stt`; `core.generate_with_ollama`, `core.process_meeting_command`, `core.update_meeting_summary`, `core.run_agentic_workflow` → `llm`; `core.run_searxng_search` → `research`; `core.generate_artifact` → `artifacts`; `core.dispatch_outbox_events` → `outbox`; `core.health_probe` → `maintenance`; Celery default queue remains `default` for unmapped tasks. |
| 2026-05-22 | Current retry/dead-letter behavior | `JobRun.start_job` increments attempts and `fail_job` marks `failed` until attempts >= max_attempts then `dead_letter`; current helpers mutate loaded model without row locks. `OutboxEvent` uses atomic claim, 5 attempts, delays `[5,30,120,300]`, preserves failed/dead-letter rows for replay/status. Prod worker command already listens to `default,stt,llm,research,artifacts,outbox,maintenance` with concurrency 1 and prefetch 1. |

## Blockers

| Date | Blocker | Resolution |
|------|---------|------------|

| 2026-05-22 10:30 | Task started | Runtime V2 lane-runner execution |
| 2026-05-22 10:30 | Step 0 started | Preflight |