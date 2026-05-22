# R001 Plan Review — Step 1: Design idempotency contract

Verdict: APPROVE

Plan now covers required contract: key sources, scope, replay/conflict/in-progress behavior, missing-key/no-workspace behavior, expired-lock recovery, response cache policy, hash rules, async duplicate suppression, and test targets.

## Must preserve during implementation

- Required write paths must reject missing `Idempotency-Key` before domain writes. Existing tests without keys may need updates.
- Key reservation/reclaim/finalize must be atomic. Domain row + `JobRun` + `OutboxEvent` + idempotency response cache must commit together; Celery enqueue only via `transaction.on_commit()` after finalize.
- Replay must return cached first response and bypass view/service code. Assert no duplicate rows, jobs, outbox events, file writes, or enqueue calls.
- Only successful `2xx`/`201`/`202` required writes should be cached. Validation/permission/client errors should release/delete reservation; `5xx` must not cache.
- Same key with changed canonical payload/scope must stay deterministic `409`.
- Active workspace must be required for covered paths; avoid nullable-workspace unique-constraint gap.

## Watch points

- Multipart audio hashing is risky if middleware parses/uploads naively. Ensure file stream remains usable and memory cost stays bounded for 5–10 sec chunks.
- Define exact precedence when both workspace and key are missing, then test it.
- Existing middleware currently raw-hashes `request.body` and caches any JSON status. Implementation must tighten this to match contract, not leave fallback behavior active for required paths.
- Service helpers (`request_artifact`, `request_audio_transcription`, command/job creators) need no-middleware duplicate defense only if reachable outside required HTTP flow; otherwise document boundary clearly.

## Required tests

- Missing key: `428` on each required endpoint.
- No active workspace: `400`, no `IdempotencyKey` row.
- Replay: same response id/status, object/job/outbox/enqueue counts remain one.
- Conflict: same key, incompatible canonical payload => `409`.
- In-progress/expired lock: unexpired duplicate => `409`; expired unfinalized lock can be reclaimed.

Step 1 may proceed to implementation.
