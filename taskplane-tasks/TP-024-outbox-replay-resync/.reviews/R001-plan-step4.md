# R001 Plan Review — Step 4 Verification

Status: REVISE

Finding: Step 4 plan too thin for completion criteria. Current checklist repeats prompt but does not name exact targeted test commands, migration checks, or docs/status validation needed for outbox replay/resync change.

Required fixes:

1. Add exact API targeted test command:
   - `cd apps/api && python -m pytest core/tests/test_outbox_dispatcher.py core/tests/test_outbox_replay_resync.py`
   - Include any existing WebSocket/snapshot regression tests touched by implementation if outside those files.

2. Add Django system + migration sanity checks:
   - `cd apps/api && python manage.py check`
   - `cd apps/api && python manage.py makemigrations --check --dry-run`
   Reason: task added outbox fields/indexes; verification must prove migrations match models.

3. Add serialization/replay regression coverage expectation before delivery:
   - Confirm tests cover success/failure/dead-letter retry, stale in-progress reclaim, valid cursor replay, cursor_unknown fallback, truncation/paging, failed/dead-letter/unpublished rows included in REST replay, WS access/member behavior.
   - If not all covered by targeted tests, plan must list extra pytest node ids or gap/follow-up in `STATUS.md`.

4. Clarify feasible full gates:
   - Backend: if time allows, `cd apps/api && python -m pytest`.
   - Frontend: `cd apps/web && npm run test` and `cd apps/web && npm run build` only if frontend/API contract changes require and deps installed; otherwise record “not run” with reason.

5. Keep required repo hygiene checks:
   - `git diff --check`
   - `git status --short`
   - Record exact commands/results in `STATUS.md` as prompt requires.

Approve after Step 4 plan names commands above and explains any skipped full gates.
