# R001 Plan Review — Step 3: Add coverage tests

Verdict: APPROVE

Plan now matches task contract and Step 2 implementation shape.

Required coverage present:
- New `apps/api/core/tests/test_idempotency_coverage.py`.
- Existing tests using required POST endpoints get `Idempotency-Key` updates.
- Replay + duplicate suppression checks for command, transcript, audio, artifact, and job paths.
- Missing/malformed key checks.
- Active-workspace/no-workspace scope checks.
- JSON + multipart conflict checks.
- Client-error reservation release checks.
- Counts for domain rows, `JobRun`, `OutboxEvent`, and mocked enqueue calls.

Implementation notes for worker:
- Enumerate generic job endpoints explicitly in tests: `generate`, `research`, `agentic-workflows`.
- Use `captureOnCommitCallbacks(execute=True)` around first successful requests when asserting Celery `apply_async` count.
- Patch exact task apply_async targets used by services: `core.tasks.process_meeting_command.apply_async`, `transcribe_audio_chunk.apply_async`, `generate_artifact.apply_async`, `generate_with_ollama.apply_async`, `run_searxng_search.apply_async`, `run_agentic_workflow.apply_async`.
- For multipart audio replay, post equivalent file content with same filename/fields; assert same response id and one `AudioChunk`/`JobRun`/enqueue.
- For validation-error release, reuse same key after invalid payload with corrected payload; expect success, not stuck `in_progress`.

No plan blockers.
