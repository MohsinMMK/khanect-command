# TP-027: Celery Queue and Dead-Letter Hardening — Status

**Status:** 🟡 In Progress
**Iteration:** 1
**Current Step:** Step 1: Design queue/dead-letter policy
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-22

## Step 0: Preflight

- [x] Confirm working tree status at task start
- [x] Inspect Celery config, tasks, JobRun helpers, outbox dispatcher, and worker command
- [x] Map current async tasks to target queues

## Step 1: Design queue/dead-letter policy

**Status:** 🟨 In Progress

- [x] Define queue names and routing rules
- [x] Define retry/backoff/dead-letter behavior by job category
- [x] Define conservative CPU worker guidance
- [x] Decide schema/config changes
- [x] Resolve R001 retry/backoff/dead-letter policy gaps
- [x] Resolve R001 outbox attempt-count conflict
- [x] Resolve R001 atomic JobRun state-machine details
- [x] Resolve R001 queue config current-state plan
- [ ] Resolve R001 retry-doc drift decision
- [ ] Resolve R001 terminal duplicate-delivery task guard
- [ ] Resolve R001 retry helper contract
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
| 2026-05-22 | Step 1 policy draft | Queues: `default` fallback/small app tasks, `stt` faster-whisper, `llm` Ollama/OpenAI summaries/commands/agentic, `research` SearXNG, `artifacts` generation, `outbox` WebSocket publish, `maintenance` health/cleanup. Route via `CELERY_TASK_QUEUES` + `CELERY_TASK_ROUTES`; keep explicit `apply_async(queue=...)` matching routes. |
| 2026-05-22 | Step 1 retry/dead-letter draft | Use DB-visible `JobRun` state as source of truth: atomic `start_job`, `succeed_job`, `fail_job`; set category max attempts at creation where needed: STT 3, LLM 2 for generation/commands/summaries/agentic, research 3, artifacts 2, maintenance/health default 1/no JobRun. Provider tasks will be `bind=True` and call `self.retry(countdown=...)` after `fail_job`; Celery `max_retries = JobRun.max_attempts - 1`; final task attempt re-raises after `fail_job` marks `dead_letter`. Do not retry validation/mismatch/unsupported errors. |
| 2026-05-22 | Step 1 exact backoff table | STT: max 3, countdown `[10,30]`, dead-letter on 3rd failed run. LLM/command/summary/agentic: max 2, countdown `[5]` then dead-letter. Research: max 3, countdown `[30,120]`, dead-letter on 3rd. Artifacts: max 2, countdown `[10]`, dead-letter on 2nd. Outbox: keep model default 5 (no migration), dispatcher delays `[5,30,120,300]`, dead-letter on 5th failed publish; existing rows unchanged. Maintenance/default: no JobRun retry unless explicit future task requires it. |
| 2026-05-22 | Step 1 atomic state machine | `start_job` will lock/guard row and only transition `queued`/`failed` -> `running`, increment attempts, clear stale `finished_at`, leave terminal `succeeded`/`dead_letter` unchanged for duplicate delivery. `succeed_job` will guard `running` -> `succeeded`. `fail_job` will guard active/nonterminal rows, set `failed` when attempts < max_attempts and `dead_letter` when attempts >= max_attempts, preserve `last_error`/`finished_at`, emit event after commit path. Duplicate redelivery after success returns current terminal row without incrementing attempts. |
| 2026-05-22 | Step 1 CPU/config draft | CPU MVP guidance stays conservative: worker prefetch 1, prod worker concurrency 1 for combined queues; if split later, only run heavy `stt`/`llm` concurrency 1. Current routes and prod `-Q default,stt,llm,research,artifacts,outbox,maintenance` already exist; implementation should add queue constants plus explicit `CELERY_TASK_QUEUES`/tests and avoid compose churn unless tests prove command drift. Schema migration not needed. |

## Blockers

| Date | Blocker | Resolution |
|------|---------|------------|

| 2026-05-22 10:30 | Task started | Runtime V2 lane-runner execution |
| 2026-05-22 10:30 | Step 0 started | Preflight |
| 2026-05-22 10:33 | Review R001 | plan Step 1: REVISE |
| 2026-05-22 10:35 | Review R001 | plan Step 1: REVISE |
