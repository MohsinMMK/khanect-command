# R001 Code Review — Step 3: Add coverage tests

Status: REVISE

## Findings

1. `apps/api/core/tests/test_idempotency_coverage.py:107-123` — Generic job replay test misses required outbox/domain assertions. Step/status require replay counts/enqueues/outbox for generic job paths. Current test only checks `JobRun` count and enqueue once. Regression could create duplicate `llm.queued`, `research.queued`, or `workflow.run.queued` events, or duplicate `ResearchTask` / `WorkflowRun`, and still pass. Add per-case expected `OutboxEvent` count, plus `ResearchTask` and `WorkflowRun` count/id replay assertions where applicable.

2. `apps/api/core/tests/test_idempotency_coverage.py:67-88` — Audio replay test name/mission claims file coverage, but no file-system assertion. Regression could write extra orphan audio file on replay/conflict and test would still pass because DB count stays one. Assert stored media files count/path before+after replay/conflict, or mock storage/write path and assert single write.

## Verification

- `cd apps/api && python3 manage.py test core.tests.test_idempotency_coverage --verbosity=2` failed locally: `ModuleNotFoundError: No module named 'django'`.

## Notes

Good coverage added for required-key, malformed key, no active workspace, client-error release, JSON/multipart conflict, and core replay ids/counts. Need close above coverage gaps before approving Step 3.
