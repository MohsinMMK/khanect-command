# R001 Plan Review — Step 3 Coverage Tests

Decision: REVISE

Step 3 direction is right, but plan too thin for contract. Current implementation makes required endpoints reject missing `Idempotency-Key`; existing tests still post to those endpoints without headers. If Step 3 only adds new file, suite will fail and regressions can hide.

## Required plan fixes

- Add explicit update pass for existing tests touching required paths:
  - `test_command_workflow.py`
  - `test_audio_transcription.py`
  - `test_provider_jobs.py`
  - any artifact/agentic tests posting to required endpoints
- Add idempotency headers to existing happy-path tests unless test intent is missing-key behavior.
- For validation/permission tests on required paths, include valid key so downstream 400/403/404 behavior remains tested.
- New `test_idempotency_coverage.py` must cover endpoint matrix, not just one generic replay.

## Must-cover scenarios in new tests

- Command replay: same key/body returns same command id; counts stay at one for `MeetingCommand`, `JobRun`, relevant `OutboxEvent`; `process_meeting_command.apply_async` called once.
- Transcript replay: same key/body returns same segment id; `TranscriptSegment` and outbox counts stay at one if outbox emitted.
- Audio replay: same key/form/file bytes returns same chunk id; `AudioChunk`, STT `JobRun`, queued outbox, stored file, and `transcribe_audio_chunk.apply_async` stay at one.
- Artifact replay: same key/body returns same artifact id; `GeneratedArtifact`, artifact `JobRun`, outbox, and `generate_artifact` enqueue stay at one.
- Generic job replay: `generate`, `research`, and `agentic-workflows` at least one concrete test each or parameterized coverage; no duplicate `JobRun`/outbox/enqueue.
- Conflict: same key with incompatible JSON payload returns 409 and creates no second domain row/job.
- Multipart conflict: same audio key with different file bytes or behavior-affecting field returns 409.
- Missing key: each required path family returns 428 before domain write.
- Malformed key: blank/whitespace/overlong/non-printable key returns 400 before domain write.
- No active workspace: required path returns 400 and creates no `IdempotencyKey` with `workspace=None`.
- Workspace scope: same key in different user/workspace does not replay other workspace response; active workspace mismatch remains rejected.

## Test mechanics expected

- Use `captureOnCommitCallbacks(execute=True)` around requests where enqueue happens via `transaction.on_commit()`.
- Patch task `.apply_async`/`.delay` at actual call sites and assert exactly once across first request + replay.
- Assert persisted `IdempotencyKey.response_status` and response body for at least one success path.
- Assert validation/client-error paths release reservation: corrected retry with same key can proceed, or no unfinalized key remains.
- For multipart audio, create fresh `SimpleUploadedFile` per POST with same name/content for replay hash stability.

Revise Step 3 plan with concrete test list + existing-test update list before implementation.
