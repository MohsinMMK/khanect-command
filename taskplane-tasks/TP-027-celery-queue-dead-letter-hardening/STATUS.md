# TP-027: Celery Queue and Dead-Letter Hardening — Status

**Status:** ✅ Complete
**Iteration:** 3
**Current Step:** Step 6: Delivery
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-22

## Step 0: Preflight

- [x] Confirm working tree status at task start
- [x] Inspect Celery config, tasks, JobRun helpers, outbox dispatcher, and worker command
- [x] Map current async tasks to target queues

## Step 1: Design queue/dead-letter policy

**Status:** ✅ Complete

- [x] Define queue names and routing rules
- [x] Define retry/backoff/dead-letter behavior by job category
- [x] Define conservative CPU worker guidance
- [x] Decide schema/config changes
- [x] Resolve R001 retry/backoff/dead-letter policy gaps
- [x] Resolve R001 outbox attempt-count conflict
- [x] Resolve R001 atomic JobRun state-machine details
- [x] Resolve R001 queue config current-state plan
- [x] Resolve R001 retry-doc drift decision
- [x] Resolve R001 terminal duplicate-delivery task guard
- [x] Resolve R001 retry helper contract
- [x] Resolve R001 outbox migration contradiction
- [x] Resolve R001 `start_job` duplicate running contract
- [x] Clarify R001 retry countdown index and nonretryable tests
- [x] Resolve R001 stale running job policy
- [x] Resolve R001 nonretryable terminal policy
- [x] Plan review complete

## Step 2: Implement Celery queue routing

**Status:** ✅ Complete

- [x] Configure Celery routes/queues
- [x] Route current tasks to correct queues
- [x] Keep local/test defaults safe

## Step 3: Harden JobRun retry/dead-letter transitions

**Status:** ✅ Complete

- [x] Revise Step 3 plan for R001: terminal fail helper, outbox migration, transition contract
- [x] Resolve R001 atomic succeed/fail/dead-letter helper plan
- [x] Resolve R001 attempt-token guard plan
- [x] Make JobRun transitions atomic and observable
- [x] Mark failed vs dead-lettered consistently
- [x] Preserve outbox events on dispatch failure

## Step 4: Add queue/dead-letter tests

**Status:** ✅ Complete

- [x] Revise Step 4 plan with route, JobRun, task, outbox, migration test matrix
- [x] Resolve R001 Step 4 retry/backoff, nonretryable task-path, router, migration test plan
- [x] Create `test_celery_queue_dead_letter.py`
- [x] Cover route resolution
- [x] Cover retry exhaustion to dead-letter
- [x] R001 add Celery retry/backoff contract tests
- [x] R001 assert retry countdown/max_retries for stt/llm/research/artifacts
- [x] R001 add task-level stale success no side effects test
- [x] R001 re-check STT attempt after provider before domain mutation/retry
- [x] R001 add nonretryable task path no-retry dead-letter test
- [x] R001 add stale attempt no side-effect/provider failure tests
- [x] R001 add outbox fresh/stale in-progress reclaim tests
- [x] Cover outbox failure preserving replay state

## Step 5: Verification

**Status:** ✅ Complete

- [x] Resolve R001 Step 5 verification matrix plan
- [x] Run targeted queue/dead-letter tests
- [x] Run `cd apps/api && python manage.py check`
- [x] Run full configured gates when feasible
- [x] Run `git diff --check`

## Step 6: Delivery

**Status:** ✅ Complete

- [x] Update operations docs if affected
- [x] Record remaining default-queue tasks
- [x] Confirm `.DONE` creation is runtime-owned (worker did not create/touch it)

## Reviews

| Step | Type | Status | Notes |
|------|------|--------|-------|
| Step 1 | Plan | Approved | R001 approved after policy revisions |
| Step 5 | Code | Approved | R001 approved after verification |

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-22 | Preflight task-to-queue matrix | `core.transcribe_audio_chunk` → `stt`; `core.generate_with_ollama`, `core.process_meeting_command`, `core.update_meeting_summary`, `core.run_agentic_workflow` → `llm`; `core.run_searxng_search` → `research`; `core.generate_artifact` → `artifacts`; `core.dispatch_outbox_events` → `outbox`; `core.health_probe` → `maintenance`; Celery default queue remains `default` for unmapped tasks. |
| 2026-05-22 | Current retry/dead-letter behavior | `JobRun.start_job` increments attempts and `fail_job` marks `failed` until attempts >= max_attempts then `dead_letter`; current helpers mutate loaded model without row locks. `OutboxEvent` uses atomic claim, 5 attempts, delays `[5,30,120,300]`, preserves failed/dead-letter rows for replay/status. Prod worker command already listens to `default,stt,llm,research,artifacts,outbox,maintenance` with concurrency 1 and prefetch 1. |
| 2026-05-22 | Step 1 policy draft | Queues: `default` fallback/small app tasks, `stt` faster-whisper, `llm` Ollama/OpenAI summaries/commands/agentic, `research` SearXNG, `artifacts` generation, `outbox` WebSocket publish, `maintenance` health/cleanup. Route via `CELERY_TASK_QUEUES` + `CELERY_TASK_ROUTES`; keep explicit `apply_async(queue=...)` matching routes. |
| 2026-05-22 | Step 1 retry/dead-letter draft | Use DB-visible `JobRun` state as source of truth: atomic `start_job`, `succeed_job`, `fail_job`; set category max attempts at creation where needed: STT 3, LLM 2 for generation/commands/summaries/agentic, research 3, artifacts 2, maintenance/health default 1/no JobRun. Provider tasks will be `bind=True` and call `self.retry(countdown=...)` after `fail_job`; Celery `max_retries = JobRun.max_attempts - 1`; final task attempt re-raises after `fail_job` marks `dead_letter`. Do not retry validation/mismatch/unsupported errors. |
| 2026-05-22 | Step 1 exact backoff table | Align implementation/docs with reliability plan where possible: STT max 3 with countdowns `[10,30]` (plan doc’s third `90s` value is documented as terminal/dead-letter after third run, not a scheduled 4th run); LLM/command/summary/agentic max 2 with `[5]` then dead-letter; research max 3 with `[30,120]`; artifacts max 2 with `[10]` and future PPTX jobs max 3 with `[30,120]`; outbox max 10 with dispatcher delays `[5,30,120,300]` capped/reused through attempt 10. Implementation will add an `AlterField` migration changing `OutboxEvent.max_attempts` default to 10 plus data migration updating existing nonterminal rows with max_attempts=5/attempts<5 to 10; terminal dead-letter/published rows unchanged. Docs will note terminal attempt semantics to resolve retry-table drift. |
| 2026-05-22 | Step 1 atomic state machine | `start_job` will lock/guard row and return transition metadata: `started=True` only when `queued`/`failed` -> `running`, increment attempts, clear stale `finished_at`; `started=False, reason=terminal` for `succeeded`/`dead_letter`; `started=False, reason=running` for already-running duplicate delivery. `succeed_job` guards `running` -> `succeeded`. `fail_job` guards active/nonterminal rows, sets `failed` when attempts < max_attempts and `dead_letter` when attempts >= max_attempts. Every JobRun-backed task must branch immediately after `start_job`: only `started=True` may call providers/domain mutation; terminal returns persisted `job.output`/status; already-running duplicate returns no-op/in-progress payload and must not call provider. Tests should cover duplicate running delivery does not double-call provider. |
| 2026-05-22 | Step 1 retry helper contract | Add shared task retry helper taking bound task, job, exception, category. Helper refreshes job after `fail_job`, checks retryable exception types only (provider circuit/transient runtime/provider failures), does not retry validation/mismatch/unsupported errors, does not retry when job is `dead_letter`, computes countdown from category table with index `min(job.attempts - 1, len(table)-1)` so first failed run attempts=1 uses first countdown, and calls `self.retry(exc=exc, countdown=countdown, max_retries=max(job.max_attempts - 1, 0))`. Tasks final exception path re-raises original error after terminal `dead_letter` so Celery records failure while DB remains source of truth. Tests should assert at least one nonretryable mismatch/validation path does not call retry. Outbox success/failure both increment attempts intentionally; delay index for outbox uses same capped formula. Nonretryable JobRun-backed errors must be terminal immediately: helper/fail path sets status `dead_letter` (or max_attempts to current attempts before fail) so future `start_job` returns terminal and task skips provider/domain mutation. |
| 2026-05-22 | Step 1 stale running policy | `start_job` uses category stale threshold from task limits/backoff policy: STT 180s, LLM/command/summary/agentic 90s, research 360s, artifacts 180s, default 300s. Fresh `running` duplicate returns `started=False, reason=running` and no side effects. Stale `running` (started_at older than threshold) is treated as abandoned retry: if attempts < max_attempts, transition to `running`, increment attempts, clear finished_at/last_error as needed, allow side effects; if attempts >= max_attempts, mark `dead_letter` and return terminal. Tests should simulate stale running duplicate reaching retry/dead-letter and fresh running duplicate skipping provider. |
| 2026-05-22 | Step 3 implementation plan after R001 | Add `JobStartResult(started, reason, job, attempt_number)` and transition result metadata. `start_job(job_or_id, category=...)` refetches by id with `select_for_update`; transitions eligible queued/failed/stale-running to running with `started_at=now`, `finished_at=None`, attempts+1 and returns `attempt_number=job.attempts`; terminal/fresh-running returns `started=False`. `succeed_job`, `fail_job`, and `dead_letter_job` refetch by id inside `transaction.atomic()` with `select_for_update`/guarded status plus `expected_attempt` token: only mutate when `job.status == running` and `job.attempts == expected_attempt`; stale completion with mismatched attempt no-ops with structured log and emits no success/failure event. Allowed transitions: `succeed_job` only current-attempt `running -> succeeded`; `fail_job` only current-attempt active `running -> failed` or `running -> dead_letter` when exhausted/terminal; terminal rows unchanged. Helpers return refreshed job plus no-op/transition reason and emit logs/events only when transition actually changes state. All JobRun-backed tasks become `bind=True`, branch on `JobStartResult`, and pass `start_result.attempt_number` to completion/failure helpers. Step 3 includes OutboxEvent max_attempts default/data migration to 10 and Step 4 tests old attempt cannot overwrite newer running/succeeded/dead-letter state plus terminal nonretryable preserving max_attempts. |
| 2026-05-22 | Step 4 test matrix | Route tests use actual Celery router resolution (`app.amqp.router.route(...)`) for every named task plus unknown default and assert `CELERY_TASK_QUEUES` contains `default/stt/llm/research/artifacts/outbox/maintenance`. JobRun tests cover queued/failed starts, fresh/stale running, stale max dead-letter, fail before/exhausted, stale expected_attempt no-op with no success/failure event/domain mutation, terminal no restart, terminal nonretryable dead-letter preserving max_attempts. Representative task tests mock at least STT provider to prove terminal/fresh-running duplicate skips provider/domain mutation and provider failure reaches failed/dead-letter statuses; add nonretryable command/job mismatch or validation path asserting no provider call, no Celery retry, terminal dead-letter. Retry tests cover helper/task retry scheduling for stt/llm/research/artifacts: first retryable failure uses expected countdown/max_retries and exhausted attempt leaves dead_letter/no retry. Outbox tests cover failed publish preserving row/payload/replay fields, final max_attempts=10 dead-letter exclusion, capped delay, stale vs fresh in_progress reclaim. Migration/default coverage: assert model default max_attempts=10 and inspect/run migration function for nonterminal max_attempts=5 -> 10 while terminal rows stay unchanged if feasible; otherwise inspect migration file and record reason. |
| 2026-05-22 | Step 5 verification matrix | Run targeted `cd apps/api && python -m pytest core/tests/test_celery_queue_dead_letter.py` and uv fallback if needed; related regressions `test_provider_foundation.py`, `test_provider_jobs.py`, `test_audio_transcription.py`, `test_summary_workflow.py`, and outbox tests found by grep; prefer `python -m pytest core/tests` when feasible. Run `python manage.py makemigrations --check --dry-run`, `python manage.py check`, Celery router assertions through tests, `git diff --check`, and `git status --short`. If deps/services missing, record exact command/failure in STATUS, not pass. No VPS/deploy/container mutation. |
| 2026-05-22 | Targeted test attempt | `cd apps/api && python3 -m pytest core/tests/test_celery_queue_dead_letter.py` failed: no pytest installed. `cd apps/api && uv run --extra dev pytest core/tests/test_celery_queue_dead_letter.py` collected tests but errored creating DB because Postgres host `db` is not resolvable locally. |
| 2026-05-22 | Django check | `cd apps/api && python3 manage.py check` failed: `ModuleNotFoundError: No module named 'django'`; uv fallback `cd apps/api && uv run --extra dev python manage.py check` passed: `System check identified no issues (0 silenced).` |
| 2026-05-22 | Related regression attempt | `cd apps/api && uv run --extra dev python manage.py makemigrations --check --dry-run` completed before pytest in chained command with no reported migration drift. Related regression pytest command for provider/audio/summary/outbox tests errored because Postgres host `db` is not resolvable locally. |
| 2026-05-22 | Diff hygiene | `git diff --check` passed. `git status --short` showed only STATUS.md modified at checkpoint time. |
| 2026-05-22 | Remaining default-queue tasks | None of current named core tasks intentionally remain on `default`; `default` is fallback for unknown/unmapped small tasks only. |
| 2026-05-22 | `.DONE` handling | `.DONE` file intentionally not created by worker; runtime/orchestrator owns `.DONE` creation per execution rules. |
| 2026-05-22 | Step 1 CPU/config draft | CPU MVP guidance stays conservative: worker prefetch 1, prod worker concurrency 1 for combined queues; if split later, only run heavy `stt`/`llm` concurrency 1. Current routes and prod `-Q default,stt,llm,research,artifacts,outbox,maintenance` already exist; implementation should add queue constants plus explicit `CELERY_TASK_QUEUES`/tests and avoid compose churn unless tests prove command drift. Schema migration is required only for outbox max_attempts default/data alignment above; no JobRun schema change planned. |

## Blockers

| Date | Blocker | Resolution |
|------|---------|------------|

| 2026-05-22 10:30 | Task started | Runtime V2 lane-runner execution |
| 2026-05-22 10:30 | Step 0 started | Preflight |
| 2026-05-22 10:33 | Review R001 | plan Step 1: REVISE |
| 2026-05-22 10:35 | Review R001 | plan Step 1: REVISE |
| 2026-05-22 10:36 | Review R001 | plan Step 1: REVISE |
| 2026-05-22 10:38 | Review R001 | plan Step 1: REVISE |
| 2026-05-22 10:40 | Review R001 | plan Step 1: APPROVE |
| 2026-05-22 10:41 | Review R001 | plan Step 2: APPROVE |
| 2026-05-22 10:43 | Review R001 | code Step 2: APPROVE |
| 2026-05-22 10:44 | Review R001 | plan Step 3: REVISE |
| 2026-05-22 10:45 | Review R001 | plan Step 3: REVISE |
| 2026-05-22 10:47 | Review R001 | plan Step 3: REVISE |
| 2026-05-22 10:48 | Review R001 | plan Step 3: APPROVE |
| 2026-05-22 10:52 | Review R001 | code Step 3: APPROVE |
| 2026-05-22 10:53 | Review R001 | plan Step 4: REVISE |
| 2026-05-22 10:55 | Review R001 | plan Step 4: REVISE |
| 2026-05-22 10:56 | Review R001 | plan Step 4: APPROVE |
| 2026-05-22 10:58 | Review R001 | code Step 4: REVISE |
| 2026-05-22 11:01 | Review R001 | code Step 4: REVISE |
| 2026-05-22 11:08 | Review R001 | code Step 4: REVISE |

| 2026-05-22 11:22 | Exit intercept reprompt | Supervisor provided instructions (489 chars) — reprompting worker |
| 2026-05-22 11:25 | Review R001 | code Step 4: REVISE |
| 2026-05-22 11:28 | Review R001 | code Step 4: REVISE |
| 2026-05-22 11:32 | Review R001 | code Step 4: REVISE |
| 2026-05-22 11:36 | Review R001 | code Step 4: REVISE |
| 2026-05-22 11:39 | Review R001 | code Step 4: REVISE |
| 2026-05-22 11:42 | Review R001 | code Step 4: REVISE |
| 2026-05-22 11:45 | Review R001 | code Step 4: REVISE |
| 2026-05-22 11:47 | Review R001 | code Step 4: REVISE |
| 2026-05-22 11:50 | Review R001 | code Step 4: APPROVE |
| 2026-05-22 11:51 | Review R001 | plan Step 5: REVISE |
| 2026-05-22 11:52 | Review R001 | plan Step 5: APPROVE |
| 2026-05-22 11:56 | Review R001 | code Step 5: APPROVE |

| 2026-05-22 12:00 | Exit intercept close | Supervisor directed session close: "close" |
| 2026-05-22 12:00 | Worker iter 1 | done in 5375s, tools: 429 |
| 2026-05-22 12:00 | No progress | Iteration 1: 0 new checkboxes (1/3 stall limit) |
| 2026-05-22 12:00 | Step 0 started | Preflight |
| 2026-05-22 12:01 | Exit intercept close | Supervisor directed session close: "close" |
| 2026-05-22 12:01 | Worker iter 2 | done in 63s, tools: 10 |
| 2026-05-22 12:01 | No progress | Iteration 2: 0 new checkboxes (2/3 stall limit) |
| 2026-05-22 12:01 | Step 0 started | Preflight |
| 2026-05-22 12:02 | Exit intercept close | Supervisor directed session close: "close" |
| 2026-05-22 12:02 | Worker iter 3 | done in 63s, tools: 6 |
| 2026-05-22 12:02 | No progress | Iteration 3: 0 new checkboxes (3/3 stall limit) |
| 2026-05-22 12:02 | Task blocked | No progress after 3 iterations |