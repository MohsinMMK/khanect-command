# R001 Plan Review — Step 1

Verdict: REVISE

## Findings

1. Reliability-plan retry policy drift not handled. `docs/architecture/reliability-hardening-plan.md` says outbox max 10, STT `10s,30s,90s`, LLM `5s,20s`, research `30s,2m,5m`, artifacts `10s,30s`/PPTX 3 attempts. Status policy uses outbox 5, shorter retry tables, no architecture-doc update/justification. Step says policy should match reliability plan. Fix: align policy or explicitly plan doc update/amendment with reason.

2. Duplicate-delivery no-op contract incomplete. Plan says `start_job` returns terminal row unchanged, but task code will continue unless caller checks. Redelivered succeeded/dead-letter job could call provider and emit duplicate side effects. Fix: define task guard: after `start_job`, if terminal/no-op, return persisted output or skip before provider/domain mutation.

3. Celery retry ↔ `JobRun.attempts` coupling too vague. Plan says `bind=True`, `self.retry`, `max_retries = JobRun.max_attempts - 1`, final re-raise. Celery `max_retries` is static unless passed to `retry`; `JobRun.max_attempts` can vary per row. Fix: define helper using refreshed `job.attempts`, retryable exception class, countdown table, and `self.retry(countdown=..., max_retries=job.max_attempts - 1)` only when `job.status != dead_letter` and error retryable.

## Required plan changes

- Add explicit doc-drift decision for retry/backoff/outbox max attempts.
- Add terminal duplicate-delivery branch requirement for every JobRun-backed task.
- Add exact retry helper/contract, including non-retryable validation/mismatch behavior and no retry after dead-letter.

After these, Step 1 plan good to implement.
