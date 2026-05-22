# R001 Plan Review — Step 1: Design idempotency contract

Verdict: **Changes requested**

Plan covers main endpoint list, base scope, replay/conflict semantics, and no-migration intent. Good start. Not enough for TP-025 completion. Several contract gaps can let duplicate writes or stuck retries survive.

## Must fix before Step 2

1. **Missing-key behavior undefined.**
   Required paths say `Idempotency-Key` source, but existing middleware skips requests without key. That means client retry without key still duplicates commands/audio/transcripts/artifacts/jobs. Contract must say required MVP paths return `400`/`428` when key missing, or explicitly document safe equivalent per path. Current plan does neither.

2. **Stuck in-progress keys have no recovery contract.**
   Existing model has `locked_until`, but middleware does not set/use it. If process crashes after domain write before response capture, same key returns `409 in progress` forever. Contract must define lock TTL/recovery behavior or cleanup path, especially because plan relies on response replay.

3. **Transaction boundary mismatch.**
   Key reservation/response capture lives in middleware outside domain service transactions. Step 2 requires transaction boundaries around key + domain write + outbox where applicable. Contract should specify implementation pattern: middleware-only best-effort, or view/service-level idempotency finalization inside same `atomic()` block. Current “no migration, tighten on_commit” does not address atomicity between `IdempotencyKey`, domain rows, and outbox rows.

4. **Nullable workspace uniqueness risk.**
   Unique constraint `(user, workspace, method, path, key)` does not de-dupe rows when `workspace IS NULL` in PostgreSQL. Existing middleware can scope to `workspace=None` before views reject/resolve workspace. Contract says workspace prevents cross-workspace replay, but does not define behavior when no active workspace. Required write paths should require active workspace before reserving key, or schema/scope must avoid nullable uniqueness hole.

5. **Multipart audio hash contract weak.**
   “Hash encoded multipart body” means retry must reproduce exact boundary/encoding, not just same file/fields. Many clients cannot guarantee that. This may cause false 409 for valid audio retry. Contract should prefer canonical hash over validated fields + file digest, or require client-supplied stable upload/chunk id and document exact retry requirement.

6. **Replay freshness ambiguous for async jobs.**
   Plan says replay returns queued/running/succeeded resource payload “through stored response.” Stored response is first 202 snapshot, not current job state. Contract must choose: static replay snapshot vs current resource lookup. If static, say client must GET returned job/artifact for current state.

## Should clarify

- Header key format/length, max age/retention, and whether same key can be reused after TTL.
- Whether service-layer callers need idempotency params/fallbacks, or HTTP middleware is only supported contract.
- Test plan should assert no duplicate `OutboxEvent` and no duplicate Celery enqueue for replay, not only no duplicate domain rows.
- STATUS discovery claims existing idempotency tests cover meetings, but current `apps/api/core/tests` grep shows no `Idempotency-Key` tests. Recheck and correct status.

## Recommended Step 1 update

Update `STATUS.md` contract with:

- Missing key response per required endpoint.
- Active workspace precondition and null-workspace handling.
- In-progress TTL/recovery semantics using `locked_until` or equivalent.
- Atomic finalize pattern for key/domain/outbox/response, or explicit accepted limitation with mitigation.
- Stable audio/transcript canonical payload hashing rules.
- Async replay freshness rule and client follow-up GET guidance.

After these changes, plan likely acceptable for Step 2.
