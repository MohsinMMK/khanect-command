# R001 Plan Review — Step 1

Verdict: **REVISE**

## Passes

- Queue map matches reliability plan: `default`, `stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`.
- CPU guidance conservative: prod combined worker concurrency 1, prefetch 1, no VPS mutation.
- Retry policy mostly concrete by category.
- JobRun atomic transition direction good: lock rows, guard terminal states, emit observable status.
- Explicit duplicate terminal guard before provider/domain side effects is right.

## Must fix before Step 2

### 1. Schema/config decision contradicts outbox policy

Plan says outbox max attempts becomes 10 with model/default update, then says schema migration not needed.

Current model: `OutboxEvent.max_attempts = PositiveIntegerField(default=5)`.

Changing ORM/default to 10 needs explicit implementation choice:

- add Django migration (`AlterField`) and maybe data migration for existing nonterminal rows, or
- keep model default 5 and only document 5, or
- set max attempts at event creation without model default migration.

Pick one. STATUS must not say both “migration/model default update” and “schema migration not needed”.

### 2. `start_job` duplicate/running behavior not defined enough

Plan says `start_job` only transitions `queued`/`failed` -> `running`, terminal unchanged. But tasks only branch on terminal/no-op.

If duplicate delivery sees `running`, helper may return `running`; task may still call provider and mutate domain without incrementing attempt. With `acks_late=True`, this matters.

Define helper contract with transition result, e.g.:

- `started=True`: caller may do side effects.
- `started=False` terminal: return persisted output/status.
- `started=False` already running/non-eligible: skip provider/domain mutation and return no-op/in-progress payload, or only resume if stale policy explicitly says so.

Tests should cover duplicate `running` delivery does not call provider twice.

## Should fix

- Retry helper should define countdown index from post-failure `job.attempts` precisely. Example: first failed run (`attempts=1`) uses first countdown.
- Retryable exception list should include provider transient/circuit errors but avoid retrying deterministic input mismatch/validation/unsupported cases. Plan says this; tests should assert at least one nonretryable case.
- Outbox policy says delays capped/reused through attempt 10. Document exact formula and whether success increments attempts remains intentional.

## Reviewer notes

Step 1 close, but two contradictions can cause wrong implementation. Update STATUS policy, then proceed.
