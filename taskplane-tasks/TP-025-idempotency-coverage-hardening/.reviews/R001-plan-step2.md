# R001 Plan Review — Step 2 Backend Idempotency Enforcement

Decision: APPROVE

Revised Step 2 plan now covers blockers from prior review. Contract plus Step 2 checklist gives enough implementation guardrails for backend edits.

## Must preserve during implementation

- Required MVP write paths must reject missing `Idempotency-Key` with 428 before reservation.
- Required paths must resolve active workspace before key creation; no `workspace=None` idempotency rows.
- Key validation must run before reservation: stripped, 1-160 chars, printable non-whitespace.
- Reservation must be atomic and race-safe: create/replay/conflict/in-progress/reclaim expired lock only with same canonical hash rules.
- Required views must finalize success response inside same `transaction.atomic()` as domain write, `JobRun`, and `OutboxEvent`.
- Celery enqueue must move to `transaction.on_commit()` for required async paths.
- Replays must bypass view/service code and not duplicate rows, jobs, outbox events, files, or enqueue calls.
- Required paths must cache only successful 2xx/201/202 responses. Validation/permission/client errors release/delete reservation; 5xx never cached.
- Multipart audio hash must be stable across boundary changes and must not store raw bytes in `IdempotencyKey`.
- Audio file write failure/rollback path needs cleanup or explicit accepted orphan handling backed by tests/follow-up.

## Endpoint coverage expected

- `MeetingViewSet.commands`
- `AudioChunkViewSet.create` / `perform_create`
- `TranscriptSegmentViewSet.create` / `perform_create`
- `GeneratedArtifactViewSet.create` / `perform_create`
- `MeetingViewSet.generate`
- `MeetingViewSet.research`
- `MeetingViewSet.agentic_workflows`

## Code review focus for Step 4

- Atomicity: no finalized idempotency response without matching domain write/job/outbox commit.
- Race behavior: concurrent same-key request returns in-progress, not duplicate execution.
- Scope: user + active workspace + method + canonical path + key.
- Hash: stable canonical JSON/query/multipart behavior, conflict on incompatible payload.
- Back-compat: non-required idempotency behavior not broken unless documented.

