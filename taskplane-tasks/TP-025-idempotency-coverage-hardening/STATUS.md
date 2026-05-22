# TP-025: Idempotency Coverage Hardening — Status

**Status:** 🟡 In Progress
**Iteration:** 1
**Current Step:** Step 1: Design idempotency contract
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-22

## Step 0: Preflight

- [x] Confirm working tree status at task start
- [x] Inspect existing idempotency implementation
- [x] Map required write path coverage

## Step 1: Design idempotency contract

- [x] Define key sources for required paths
- [x] Define scope rules
- [x] Define replay/conflict/in-progress semantics
- [x] Decide schema/index changes
- [ ] Plan review complete
- [ ] R001 define missing-key, active-workspace, null-workspace behavior
- [ ] R001 define in-progress TTL/recovery and atomic finalize pattern
- [ ] R001 define stable payload hashing and async replay freshness semantics

## Step 2: Implement backend idempotency enforcement

- [ ] Enforce idempotency on required writes
- [ ] Ensure duplicate async job creation returns existing job/result
- [ ] Add transaction boundaries around key + write + outbox where applicable

## Step 3: Add coverage tests

- [ ] Create `test_idempotency_coverage.py`
- [ ] Cover duplicate command submission
- [ ] Cover duplicate audio/transcript chunk submission where implemented
- [ ] Cover duplicate artifact/job creation
- [ ] Cover incompatible payload/scope conflict

## Step 4: Verification

- [ ] Run targeted idempotency tests
- [ ] Run `cd apps/api && python manage.py check`
- [ ] Run full configured gates when feasible
- [ ] Run `git diff --check`

## Step 5: Delivery

- [ ] Update docs if affected
- [ ] Record remaining non-idempotent paths
- [ ] Create `.DONE`

## Idempotency Contract

### Key sources

| Path | Required key source |
|------|---------------------|
| Commands | `Idempotency-Key` header on `POST /api/meetings/{id}/commands/` |
| Audio chunks | `Idempotency-Key` header on multipart `POST /api/audio-chunks/`; client should use meeting/session chunk ordinal or capture UUID. |
| Transcript chunks | `Idempotency-Key` header on `POST /api/transcript-segments/`; client should use meeting/session segment ordinal or capture UUID. |
| Artifact jobs | `Idempotency-Key` header on `POST /api/artifacts/`. |
| Generic job creation | `Idempotency-Key` header on `POST /api/meetings/{id}/generate/`, `research/`, and `agentic-workflows/`. |

### Scope rules

Scope remains `(user, active workspace, HTTP method, canonical path, key)`. Path gives object type and meeting detail path when applicable. Active workspace prevents cross-workspace replay. Request-body hash prevents same key masking different meeting/object/payload. For multipart audio, hash includes encoded multipart body; clients should keep same key and same payload on retry.

### Replay/conflict/in-progress semantics

First request reserves key, performs write, enqueues async work after DB commit, and stores JSON response for replay. Exact duplicate returns original response/status and must not create extra domain rows, jobs, or outbox events. Same key with different body returns HTTP 409. Concurrent duplicate before response capture returns HTTP 409 `Idempotency-Key request is still in progress`; client retries later with same key. Async job endpoints return existing queued/running/succeeded resource payload on replay through stored response.

### Schema/index decision

No migration required for coverage hardening. Existing `IdempotencyKey` fields and unique constraint cover required key scope. Implementation should add test-backed guarantees and tighten transaction/on-commit usage where service paths currently enqueue inside transactions (`request_artifact`, `request_audio_transcription`) rather than change schema.

## Reviews

| Step | Type | Status | Notes |
|------|------|--------|-------|
| Step 1 | Plan | Pending | Plan-review checkpoint |
| Step 4 | Code | Pending | Review whole implementation before delivery |

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-22 | Existing idempotency | `IdempotencyMiddleware` scopes `Idempotency-Key` by authenticated user, active workspace, method, and path; hashes raw request body; replays JSON responses; returns 409 for body mismatch or in-progress duplicate. `IdempotencyKey` unique constraint is `(user, workspace, method, path, key)`. Existing test only covers `/api/meetings/` replay/mismatch/workspace isolation. |
| 2026-05-22 | Required write path coverage map | Current middleware can cover JSON `POST /api/meetings/{id}/commands/`, `POST /api/transcript-segments/`, `POST /api/artifacts/`, `POST /api/meetings/{id}/generate/`, `POST /api/meetings/{id}/research/`, `POST /api/meetings/{id}/agentic-workflows/`, and multipart `POST /api/audio-chunks/` if same key/body replay reaches stored response. Missing hard coverage/tests: duplicate command must not create second `MeetingCommand`/`JobRun`/outbox; duplicate transcript/audio/artifact/job paths must not duplicate rows/jobs; conflict must reject same key with incompatible payload. `request_artifact()` and `request_audio_transcription()` create jobs directly with no key-aware service fallback if middleware is bypassed. |

## Blockers

| Date | Blocker | Resolution |
|------|---------|------------|

| 2026-05-22 07:40 | Task started | Runtime V2 lane-runner execution |
| 2026-05-22 07:40 | Step 0 started | Preflight |
| 2026-05-22 07:41 | Exit intercept reprompt | Supervisor provided instructions (402 chars) — reprompting worker |
| 2026-05-22 07:44 | Review R001 | plan Step 1: REVISE |
