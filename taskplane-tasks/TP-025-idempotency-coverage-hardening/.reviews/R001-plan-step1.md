# R001 Plan Review — Step 1: Design idempotency contract

Status: **REVISE**

Plan strong on required key sources, workspace scoping, replay/conflict basics, stable JSON/multipart hashing, and async replay snapshot semantics. Still has contract gaps that can create duplicate heavy work or bad retry behavior.

## Must fix before Step 2

1. **Expired in-progress takeover not concrete enough.**
   Contract says retry after `locked_until` may run request again and service/view must be duplicate-safe. For audio/artifact/command paths, current services create UUID/file/job/outbox rows with no natural lookup by idempotency key. Define exact recovery per path: reclaim key atomically, find existing domain row/job by stored response/resource reference, or mark key failed and require fresh key. Do not leave “service duplicate-safe enough” vague.

2. **`locked_until` reservation semantics missing atomic details.**
   Define initial TTL value, renewal/no-renewal behavior, and DB update shape: reserve only when no row or `locked_until < now` and `response_status is null`; use row lock/conditional update to avoid two workers taking over. Current middleware has field but no expiry logic.

3. **Response capture must not cache transient server failures.**
   Plan says store JSON response for replay. If 500/502/503 JSON is cached, client retry gets permanent failure and work may be stuck. Define store policy: cache successful accepted responses and deterministic client conflicts/errors as intended; clear/release/fail key for unexpected 5xx.

4. **Async enqueue/outbox idempotency needs stronger guarantee.**
   `transaction.on_commit()` prevents enqueue before rollback, but does not prevent duplicate enqueue if response capture fails or expired key retries. Define per job path how existing `JobRun` is reused. Consider deterministic job lookup/input uniqueness or response-resource lookup. Tests must assert Celery enqueue/outbox event count remains one across replay and recovery case if supported.

5. **Canonical hash must include all behavior-affecting inputs.**
   Contract covers JSON body and multipart fields/file content, but not query string, content type, or headers that alter behavior (`X-Workspace-Id` is scope, OK). Either include canonical query params/content type in hash or explicitly reject query params on required POST paths.

## Should fix

- Define max `Idempotency-Key` length/format behavior. Model max is 160; contract should say overlong/malformed returns 400, not DB error.
- Define whether first request 4xx validation responses are cached. If cached, same corrected payload with same key must conflict; client needs fresh key. If not cached, specify.
- Define exact affected endpoints with route names/classes, not only paths, so Step 2 implementation target clear.
- Add test requirement for missing key on every required path and no active workspace/no null-workspace key creation.

## Verdict

Do not start Step 2 yet. Revise `STATUS.md` contract with recovery, atomic lock, response-cache policy, async duplicate suppression, and hash input rules.
