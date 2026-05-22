# Plan Review: Step 1 queue/dead-letter policy

Verdict: **Changes requested**

Plan covers queue names, task mapping, CPU guidance, and likely files. Good alignment with reliability queue set: `default`, `stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`.

Blocking gaps before Step 2:

1. **Retry/backoff policy incomplete.**
   Current draft sets `max_attempts`, but does not define how failed Celery tasks retry. Current tasks call `fail_job(...)` then re-raise; no `autoretry_for`, `self.retry(countdown=...)`, or reschedule path found. Result: jobs can stay `failed` forever with attempts `< max_attempts`; dead-letter may never happen. Define per category:
   - retry trigger conditions
   - countdown/backoff values
   - Celery `max_retries` vs `JobRun.max_attempts` relationship
   - final exception path that marks `dead_letter`

2. **Outbox max attempts conflict.**
   Draft says outbox max attempts 10. Current `OutboxEvent.max_attempts` model default is 5 and existing dispatcher delays are `[5,30,120,300]`. If policy requires 10, plan must state whether to:
   - change model default + migration,
   - set `max_attempts=10` in `emit_event`, and handle old rows,
   - or keep 5 and update policy.
   “Schema migration likely not needed” currently conflicts with “outbox event max attempts 10”.

3. **Backoff table missing exact values for all categories.**
   Reliability plan gives concrete examples: STT `10s,30s,90s`, LLM `5s,20s`, outbox exponential+jitter. Step 1 artifact should include exact table for STT, LLM, research, artifacts, outbox, maintenance/default. Without this, tests cannot assert deterministic behavior.

4. **JobRun atomic transition design too vague.**
   Plan says atomic helpers, but needs state machine detail:
   - guard terminal states (`succeeded`, `dead_letter`, `cancelled`) from duplicate delivery
   - lock row or guarded `UPDATE` for `queued/failed -> running`, `running -> succeeded/failed/dead_letter`
   - define whether retry start clears `finished_at`
   - define allowed behavior when task redelivers after success

5. **Queue config plan should acknowledge current state.**
   `CELERY_TASK_ROUTES` already exists and prod worker already listens to all target queues. Missing piece is mostly explicit `CELERY_TASK_QUEUES`/constants/tests, not initial routing from zero. Update plan to avoid redundant or risky compose churn.

Recommended Step 1 revision:

- Add queue constants and `CELERY_TASK_QUEUES` plan.
- Add exact retry/backoff/dead-letter table.
- Choose actual retry mechanism (`bind=True` + `self.retry(...)` or no Celery retry with explicit documented manual retry). For this task mission, prefer bounded automatic retry for provider tasks.
- Resolve outbox 5 vs 10 attempts and migration decision.
- Define atomic JobRun state machine and duplicate-delivery behavior.

Do not proceed to implementation until above policy is recorded in `STATUS.md`.
