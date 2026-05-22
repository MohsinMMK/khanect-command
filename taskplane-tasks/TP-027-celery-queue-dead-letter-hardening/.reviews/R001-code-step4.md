# Code Review R001 — Step 4

Verdict: REVISE

## Findings

1. `ruff check` fails on new/changed files.
   - `apps/api/core/tasks.py:16` imports unused `OutboxEvent`.
   - `apps/api/core/tests/test_celery_queue_dead_letter.py:5` imports unused `SimpleNamespace`.
   Fix: remove both imports.

2. Research task no longer enters `running` before provider call.
   - `apps/api/core/tasks.py:773-790` calls SearXNG before creating workflow/tool call or setting `ResearchTask.status = RUNNING`.
   Long/failed provider call leaves UI stuck in queued until completion/failure. Previous code marked running before provider. Fix: after attempt guard, mark current-attempt domain state running before provider work; keep stale-attempt guard before mutation.

3. Artifact no longer emits `processing` before generation.
   - `apps/api/core/tasks.py:920-946` calls `generate_artifact_content()` before setting artifact `processing` and emitting `artifact.processing`.
   Long artifact generation leaves artifact queued and UI dishonest. Fix: after attempt guard, set processing + emit event before content generation; stale-attempt guard still protects stale workers.

## Verification

- Ran `cd apps/api && uv run --extra dev ruff check core/tasks.py core/tests/test_celery_queue_dead_letter.py` → fails with two F401 errors above.
- Ran `cd apps/api && uv run --extra dev pytest core/tests/test_celery_queue_dead_letter.py -q` → blocked by local DB host `db` unresolved, not conclusive.
