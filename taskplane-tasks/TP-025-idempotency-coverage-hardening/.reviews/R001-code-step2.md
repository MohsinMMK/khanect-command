# R001 Code Review — Step 2 Backend Idempotency Enforcement

Decision: REVISE

## Blocking findings

1. Meeting action idempotency scope can differ from actual meeting workspace. Middleware reserves key under active workspace from `X-Workspace-Id`/session (`apps/api/core/middleware.py:98-108`), but meeting actions use `meeting.workspace` and do not require active workspace match (`apps/api/core/views.py:487-505`, `apps/api/core/views.py:544-580`, `apps/api/core/views.py:582-597`). `MeetingViewSet.get_queryset()` only checks owned/member workspaces, not active workspace (`apps/api/core/views.py:234-241`). Result: user owning workspaces A+B can POST to meeting in B while active workspace A; first key stored under A and domain row/job/outbox created in B. Retry same request/key with active workspace B misses replay and creates duplicate command/job/research/generation/workflow. This breaks required duplicate suppression and workspace isolation semantics. Fix: required meeting actions must either reject when `meeting.workspace_id != active_workspace.id` before domain write, or scope/finalize idempotency by actual `meeting.workspace` consistently. Apply to `commands`, `generate`, `research`, and `agentic_workflows`.

## Notes

- Previous blockers fixed: downstream exceptions release reservation; `store_audio_file()` cleans saved file if DB create fails.
- No tests added yet; Step 3 expected to cover replay/conflict/counts, including active-workspace mismatch case above.

## Verification

- Ran required `git diff --name-only` and full backend diff.
- Read changed middleware/views/services plus model and task status context.
- `python3 -m compileall apps/api/core` passed.
- `cd apps/api && python manage.py check` not runnable: `python: command not found`.
- `cd apps/api && python3 manage.py check` not runnable locally: `ModuleNotFoundError: No module named 'django'`.
