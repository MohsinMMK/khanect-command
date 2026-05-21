# Code Review: Step 3 Reconnect Resync Path

## Verdict

REVISE

## Blocking findings

1. `meeting_outbox_queryset()` still scopes artifact events through current snapshot page only. `snapshot()` builds `artifact_ids` from latest 50 artifacts, then cursor validation/replay uses only those IDs for legacy artifact outbox rows (`apps/api/core/views.py:403-412`, `apps/api/core/views.py:357-366`). Result: reconnect with cursor on older artifact event, or missed legacy artifact events for older artifacts, returns `cursor_unknown` or omits events even though rows belong to meeting. Replay scope must not depend on capped artifact snapshot page. Use indexed `meeting`/`payload.meeting_id` for new rows and, for legacy artifact fallback, query artifact IDs for meeting without 50-row cap or add broader safe legacy scope.

## Non-blocking notes

- Targeted tests could not run here: `python` missing; `python3 manage.py test core.tests.test_outbox_replay_resync` fails because Django not installed in environment.
- Add regression for legacy artifact event beyond first 50 artifacts, with cursor validation + missed replay.
- Consider testing actual `MeetingConsumer` connect response via Channels communicator, not only helper auth.

