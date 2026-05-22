# Code Review: Step 2 durable outbox replay

## Verdict

APPROVE

## Findings

None blocking.

## Notes

- Prior status-age/doc issues fixed: `oldest_unpublished_age_seconds` now uses active backlog, `oldest_eligible_age_seconds` uses retry-eligible backlog, ops doc reflects state machine/dead-letter behavior.
- Durable replay contract implemented: claim/send/finalize split, conditional success/failure updates by lock token, retry backoff, max-attempt dead-letter, stable event ID serialization.
- Coverage includes success, transient failure, failed replay with same event identity, dead-letter exclusion, status counts, and fresh lock non-eligibility.

## Verification

- `git diff 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD --name-only` run.
- `git diff 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD` reviewed.
- Changed files read: prompt/status, model, migration, outbox, services, status, tests, ops doc.
- `git diff --check 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD` passed.
- `cd apps/api && python manage.py test core.tests.test_outbox_dispatcher -v 2` failed locally: `python: command not found`.
- `cd apps/api && python3 manage.py test core.tests.test_outbox_dispatcher -v 2` failed locally: `ModuleNotFoundError: No module named 'django'`.
