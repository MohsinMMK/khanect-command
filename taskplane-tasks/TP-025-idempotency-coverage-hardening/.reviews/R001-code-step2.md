# R001 Code Review — Step 2 Backend Idempotency Enforcement

Decision: REVISE

## Blocking findings

1. `IdempotencyMiddleware` leaves reserved keys locked when view raises unhandled exception. `self.get_response(request)` at `apps/api/core/middleware.py:120` has no `try/except/finally`, so `_finish_after_response()` only runs when response object returns. Any non-DRF exception after reservation leaves row with `locked_until` for 10 minutes, causing same retry to get 409 `in progress` instead of being released/retriable. Contract says 5xx never cached and reservation released. Fix: wrap downstream call; on exception call `release_idempotency(request)` then re-raise.

2. Audio upload rollback cleanup misses file-saved / DB-create-failed window. `store_audio_file()` saves file at `apps/api/core/services.py:557`, then creates `AudioChunk` at `apps/api/core/services.py:559`. `AudioChunkViewSet.create()` only deletes when `chunk` exists (`apps/api/core/views.py:742-747`). If `AudioChunk.objects.create()` or transaction/finalize path fails before function returns chunk, saved file is orphaned and retry creates another file. Step contract explicitly required audio rollback cleanup. Fix: make `store_audio_file()` delete `saved_path` on any exception after storage save, or return/track saved path before DB create.

## Verification

- Ran required git diff name-only and full diff.
- Read changed middleware/views/services/model context.
- `python3 -m compileall apps/api/core` passed.
- `cd apps/api && python3 manage.py check` not runnable locally: `ModuleNotFoundError: No module named 'django'`.
