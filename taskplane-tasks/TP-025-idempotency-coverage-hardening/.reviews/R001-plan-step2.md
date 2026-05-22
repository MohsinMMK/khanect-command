# R001 Plan Review — Step 2 Backend Idempotency Enforcement

Decision: REVISE

Step 1 contract good. Step 2 plan not yet concrete enough to implement safely. Current code has gaps that plan must explicitly cover before worker edits backend writes.

## Blocking issues

1. Required-path gating not specified in implementation sequence.
   - Existing middleware only acts when header present. Contract requires HTTP 428 for missing key on required paths.
   - Plan must define exact required path matcher/list and exclude non-required writes like meeting create unless intentionally changed.

2. Active workspace/null workspace handling needs explicit code point.
   - Existing middleware can reserve `workspace=None`, defeating uniqueness because PostgreSQL unique constraints allow multiple NULLs.
   - Plan must require active workspace before reservation on required paths and return HTTP 400 without creating key.

3. Reservation/finalization API missing.
   - Existing middleware uses plain `get_or_create`, no `locked_until`, no reclaim, no row lock/conditional update.
   - Plan must add helper methods, likely in middleware/service layer:
     - validate key
     - canonical hash request
     - reserve/replay/conflict/in-progress/reclaim
     - attach key row to request
     - finalize success inside view transaction
     - clear/delete key on validation/permission/5xx failures

4. Atomic finalize pattern not mapped per endpoint.
   - Contract says finalize idempotency in same `transaction.atomic()` as domain row/job/outbox before `on_commit` enqueue.
   - Plan must identify exact edits for:
     - `MeetingViewSet.commands`
     - `AudioChunkViewSet.perform_create`
     - `TranscriptSegmentViewSet.perform_create` if endpoint implemented
     - `GeneratedArtifactViewSet.perform_create`
     - `MeetingViewSet.generate`
     - `MeetingViewSet.research`
     - `MeetingViewSet.agentic_workflows`
   - Current service functions already use mixed transaction behavior. `request_artifact`, `request_audio_transcription`, `request_llm_generation` enqueue immediately, not `on_commit`.

5. File upload rollback risk unresolved.
   - `store_audio_file()` writes file before DB row. If transaction fails/reclaims key, duplicate retry may leave orphan file or conflict with response cache absent.
   - Plan must say whether file write occurs inside endpoint finalization with cleanup on exception, or accepted orphan risk with documented cleanup. Better: delete saved file if DB/finalize fails.

6. Middleware response capture conflicts with required-path finalize.
   - Existing middleware caches any JSON status, including validation errors and 5xx if JSON.
   - Contract says cache only successful 2xx/201/202 for required writes; delete/release on validation/permission/client errors, never cache 5xx.
   - Plan must adjust fallback capture to avoid overwriting required-path semantics.

7. Canonical hashing needs exact implementation scope.
   - Contract says sorted query params, content type family, parsed JSON canonical form, multipart fields + file name/size/SHA-256.
   - Existing `request.body` hash will false-conflict multipart boundary changes and can consume upload bodies. Plan must specify safe hashing path and memory limits.

8. Serializer response construction must be finalized before response return.
   - Required views need stored response body generated from created object/job while inside same transaction.
   - Plan must avoid relying on middleware post-response save, because that occurs after domain transaction and after possible `on_commit` enqueue.

## Required Step 2 implementation plan additions

- Add `REQUIRED_IDEMPOTENCY_PATHS` or equivalent route-aware predicate with tests.
- Add key validation: strip, length 1-160, printable non-whitespace; 400 on malformed.
- Add active workspace precheck for required paths; 400 and no `IdempotencyKey` when missing.
- Add atomic reservation helper using `select_for_update()` or conditional update plus `locked_until` reclaim.
- Add `request.idempotency_key_record` plus explicit `finalize_idempotency(request, status, body)` helper.
- Wrap each required write in one `transaction.atomic()` covering domain object, `JobRun`, `OutboxEvent`, idempotency finalize, then `transaction.on_commit()` enqueue.
- Convert immediate Celery sends in `request_artifact`, `request_audio_transcription`, and `request_llm_generation` to `transaction.on_commit()` or endpoint-controlled enqueue.
- Ensure replay bypasses view/service code and no duplicate file write/job/outbox/enqueue occurs.
- Ensure validation/permission/client errors release/delete reserved key per contract.
- Keep non-required existing idempotency behavior backward-compatible unless deliberately changed and documented.

## Suggested sequencing

1. Middleware/helpers first: required-path predicate, key validation, active workspace, canonical hash, reservation/replay/reclaim.
2. Finalization helper second: success-only cache, failure cleanup, no middleware fallback for required paths.
3. Refactor required service functions for on-commit enqueue and no immediate heavy work.
4. Wrap required view actions/perform_create methods and finalize stored response in transaction.
5. Add tests in Step 3 immediately after each endpoint or at least before further broad refactor.

## Non-blocking notes

- No migration likely OK if `locked_until` already exists.
- Keep response snapshots small; do not store raw uploaded bytes or large payloads.
- Use stable response serializers only; replay response should match first response status/body.

