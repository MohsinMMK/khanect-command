# R001 Plan Review — Step 5: Verification

Verdict: REVISE

Step 5 plan too thin for changes already made. It repeats task checklist, but does not define verification matrix needed for queue routing, JobRun atomic transitions, outbox migration/default change, and docs/regression contract.

Required plan additions:

1. Backend targeted command must be exact:
   - `cd apps/api && python -m pytest core/tests/test_celery_queue_dead_letter.py`
   - If local env requires uv: `cd apps/api && uv run --extra dev pytest core/tests/test_celery_queue_dead_letter.py`

2. Run related existing backend regressions, not only new test file. Minimum:
   - `core/tests/test_provider_foundation.py`
   - `core/tests/test_provider_jobs.py`
   - `core/tests/test_audio_transcription.py`
   - `core/tests/test_summary_workflow.py`
   - Any existing outbox tests found by grep.
   Prefer full documented backend suite: `cd apps/api && python -m pytest core/tests` when feasible.

3. Add migration/config sanity checks because Step 3 changed `OutboxEvent.max_attempts` default/data migration:
   - `cd apps/api && python manage.py makemigrations --check --dry-run`
   - `cd apps/api && python manage.py check`

4. Verify Celery runtime config beyond pytest if tests fail to import app/router. Plan should require fixing tests, not replacing runtime route assertions with settings-only checks.

5. Define feasible-gate fallback. If web tests/build or full backend suite cannot run due missing deps/services, record exact command, failure, and reason in `STATUS.md`; do not mark as pass.

6. Include final hygiene:
   - `git diff --check`
   - `git status --short`
   - Record exact commands/results in `STATUS.md` before Step 6.

No VPS/deploy commands. No concurrency or container mutation.
