# R001 Plan Review — Step 3: Harden JobRun retry/dead-letter transitions

Verdict: REVISE

## Blocking findings

1. Nonretryable terminal path still allows `max_attempts` mutation.
   - `STATUS.md` says nonretryable errors may set `max_attempts` to current attempts before fail.
   - This hides configured policy and conflicts with prior Step 1 review note.
   - Fix plan: add explicit `fail_job(..., terminal=True)` or `dead_letter_job(...)`. Preserve `max_attempts`.

2. Outbox max-attempts migration missing from Step 3 execution plan.
   - Step 1 policy requires `OutboxEvent.max_attempts` default 10 plus data migration for nonterminal rows.
   - Current model still defaults to 5.
   - Step 3 includes outbox durability, so plan must explicitly add model/default migration or state exact later step. Do not leave policy/code drift.

## Required plan updates

- Define `start_job` return type/contract in code terms, e.g. transition object with `started`, `reason`, `job`.
- State `start_job` locks by id or refetches with `select_for_update`; avoid relying on stale loaded model instances.
- State every JobRun-backed task becomes `bind=True` before using shared retry helper.
- State `started_at` and `finished_at` semantics per attempt: on accepted retry start, set `started_at=now`, clear `finished_at`; on terminal/success, set `finished_at=now`.
- Include task-side branch rule: only `started=True` may call provider or mutate domain objects; `terminal` returns persisted output/status; fresh `running` returns no-op/in-progress payload.
- Include tests in Step 4 list for explicit terminal nonretryable path preserving `max_attempts`.

## Notes

Plan otherwise strong: atomic guards, stale-running recovery, duplicate-delivery no-op, retry helper, retryable/nonretryable split, outbox event preservation all match task intent.
