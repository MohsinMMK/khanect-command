# Architecture

**Analysis Date:** 2026-05-16

## Pattern Overview

**Overall:** Full-stack Django/React modular monolith with async worker queues and transactional realtime events.

**Key Characteristics:**
- Data-first backend: persistent rows are created before events/AI work.
- REST API plus WebSocket replay/resync model.
- Celery queues isolate slow STT/LLM/search/artifact work from request latency.
- Provider health/circuit breaker layer protects CPU-only local providers.
- Frontend keeps UI honest by rendering persisted state, queued jobs, and realtime events.

## Layers

**API Boundary Layer:**
- Purpose: Validate/authenticate HTTP requests and expose CRUD/action endpoints.
- Contains: DRF viewsets and function endpoints in `apps/api/core/views.py`; routes in `apps/api/core/urls.py`.
- Depends on: serializers, services, Django auth/session, models.
- Used by: frontend API client in `apps/web/src/api.ts` and smoke scripts.

**Serialization Layer:**
- Purpose: Convert models to/from API payloads.
- Contains: `WorkspaceSerializer`, `MeetingSerializer`, `TranscriptSegmentSerializer`, `AudioChunkSerializer`, `GeneratedArtifactSerializer`, `MeetingDecisionSerializer`, `ActionItemSerializer`, `MeetingCommandSerializer`, `MeetingSummarySerializer`, `JobRunSerializer`, `ProviderHealthSerializer`, `OutboxEventSerializer` in `apps/api/core/serializers.py`.
- Depends on: models and DRF.
- Used by: viewsets and event payload builders.

**Domain Service Layer:**
- Purpose: Own write paths that need DB row + outbox event + queued job.
- Contains: `serialize_event`, `publish_event_after_commit`, `emit_event`, `create_transcript_segment`, `store_audio_file`, `request_meeting_command`, `request_summary_update`, artifact/search/LLM request helpers in `apps/api/core/services.py`.
- Depends on: Django transactions, models, tasks, Channels.
- Used by: viewsets and tasks.

**Async Job Layer:**
- Purpose: Run provider calls and long-running work outside request path.
- Contains: Celery tasks in `apps/api/core/tasks.py`; job lifecycle helpers in `apps/api/core/jobs.py`.
- Depends on: providers, services, models, provider health.
- Used by: service request helpers and Celery worker.

**Provider Layer:**
- Purpose: Encapsulate external/local provider calls and health outcomes.
- Contains: `FasterWhisperProvider`, `OllamaProvider`, `SearxngProvider` in `apps/api/core/providers.py`; `OllamaGenerationClient` in `apps/api/core/llm.py`; `SearxngSearchProvider` in `apps/api/core/search.py`; circuit helpers in `apps/api/core/provider_health.py`.
- Depends on: settings, urllib, provider-specific libraries.
- Used by: Celery tasks.

**Realtime Layer:**
- Purpose: Push persisted events to connected meeting clients.
- Contains: ASGI routing in `apps/api/config/asgi.py`, websocket routes in `apps/api/core/routing.py`, consumer in `apps/api/core/consumers.py`.
- Depends on: Channels, auth, models, outbox payload shape.
- Used by: frontend websocket client in `apps/web/src/meetingSocket.ts`.

**Frontend State/UI Layer:**
- Purpose: Fetch snapshots, reduce events, render meeting dashboard and controls.
- Contains: API wrapper `apps/web/src/api.ts`, websocket connector `apps/web/src/meetingSocket.ts`, reducer `apps/web/src/meetingReducer.ts`, components under `apps/web/src/components/`.
- Depends on: browser fetch/WebSocket, React state.
- Used by: `apps/web/src/main.tsx`.

## Data Flow

**Meeting snapshot and realtime resync:**
1. React UI selects/creates meeting in `apps/web/src/main.tsx`.
2. `MeetingDashboard` calls REST snapshot endpoint via `apps/web/src/api.ts`.
3. Backend `MeetingViewSet.snapshot` returns meeting, segments, artifacts, jobs, decisions, action items, commands, summary, and outbox events.
4. Frontend seeds reducer state in `apps/web/src/meetingReducer.ts`.
5. `connectMeetingSocket` opens `/ws/meetings/{id}/` using `apps/web/src/meetingSocket.ts`.
6. New outbox events update reducer; reconnect can resync via snapshot.

**Transcript or manual data create:**
1. Client posts to REST endpoint with session auth and optional `Idempotency-Key`.
2. `IdempotencyMiddleware` in `apps/api/core/middleware.py` replays duplicate mutating requests when key/scope match.
3. Viewset validates workspace/meeting ownership.
4. Service writes model row inside transaction.
5. Service creates `OutboxEvent` with `meeting_id` in payload.
6. `publish_event_after_commit` broadcasts only after DB commit.
7. Frontend receives event and reducer merges by id/timestamp.

**Audio STT job:**
1. Client uploads audio via audio chunk endpoint.
2. `store_audio_file` in `apps/api/core/services.py` stores raw audio before STT.
3. Service creates `AudioChunk`, `JobRun`, and `audio_chunk.queued` event.
4. Celery `transcribe_audio_chunk` runs on `stt` queue.
5. Provider updates transcript/audio/job state and emits completion/failure event.

**AI/Research/Artifact job:**
1. User requests summary, command, generic generation, search, or artifact.
2. Service creates persisted request row or job row first.
3. Celery task runs on `llm`, `research`, or `artifacts` queue.
4. Provider circuit is checked/updated.
5. Task writes result row/status and emits outbox event.

## State Management

- Backend source of truth: PostgreSQL models in `apps/api/core/models.py`.
- Realtime delivery: `OutboxEvent` rows plus Channels group publish.
- Job state: `JobRun` rows with lifecycle helpers in `apps/api/core/jobs.py`.
- Provider state: `ProviderHealth` rows and circuit helpers.
- Frontend state: reducer state in `apps/web/src/meetingReducer.ts`; REST snapshot remains recovery source after WebSocket reconnect.

## Key Abstractions

**Workspace-scoped resources:**
- Purpose: Prevent cross-workspace reads/writes.
- Examples: `Workspace`, `Meeting`, `TranscriptSegment`, `GeneratedArtifact`, `MeetingCommand` in `apps/api/core/models.py`.
- Pattern: viewsets filter by active workspace/user and validate related object ownership.

**Transactional outbox event:**
- Purpose: Reliable realtime event from committed data.
- Examples: `OutboxEvent` model, `emit_event`, `publish_event_after_commit` in `apps/api/core/services.py`.
- Pattern: create event row, publish after commit, replay from snapshot.

**Idempotency key:**
- Purpose: Avoid duplicate mutating results from retries.
- Examples: `IdempotencyKey` model and `IdempotencyMiddleware`.
- Pattern: scope + request fingerprint + stored response replay.

**Provider health:**
- Purpose: Prevent repeated calls into failing providers.
- Examples: `ProviderHealth`, `assert_provider_available`, `record_provider_success`, `record_provider_failure`.
- Pattern: failure threshold + cooldown circuit breaker.

## Entry Points

**Backend HTTP:**
- Location: `apps/api/manage.py`, `apps/api/config/urls.py`, `apps/api/core/urls.py`.
- Triggers: Django/ASGI HTTP requests.
- Responsibilities: route REST/auth/health/status endpoints.

**Backend WebSocket:**
- Location: `apps/api/config/asgi.py`, `apps/api/core/routing.py`, `apps/api/core/consumers.py`.
- Triggers: browser websocket connection.
- Responsibilities: authenticate, authorize meeting access, subscribe to group.

**Worker:**
- Location: `apps/api/config/celery.py`, `apps/api/core/tasks.py`.
- Triggers: Celery broker messages.
- Responsibilities: provider calls and async result/event writes.

**Frontend:**
- Location: `apps/web/src/main.tsx`.
- Triggers: browser loads Vite app.
- Responsibilities: auth/session bootstrap, workspace/meeting selection, dashboard rendering.

## Error Handling

**Strategy:** Persist failure states, emit honest events, and log structured context.

**Patterns:**
- Provider exceptions are converted into failed `JobRun` or provider failure counts.
- `safe_error` / `emit_structured` in `apps/api/core/logging.py` sanitize logged errors.
- `RequestLoggingMiddleware` logs request outcomes.
- Frontend `apiFetch` in `apps/web/src/api.ts` turns non-2xx responses into thrown errors with message bodies.

## Cross-Cutting Concerns

**Logging:**
- JSON/plain logging configured in `apps/api/config/settings.py`.
- Structured helpers in `apps/api/core/logging.py`.

**Validation:**
- DRF serializers at API boundary.
- Workspace/meeting ownership checks in viewsets.
- Production env validator in `apps/api/core/management/commands/validate_production_env.py`.

**Authentication:**
- Django sessions + CSRF endpoints.
- WebSocket auth through `AuthMiddlewareStack` and `AllowedHostsOriginValidator`.

**Reliability:**
- Idempotency middleware for mutating HTTP requests.
- Transactional outbox events.
- Celery queue separation: `stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`.
- Provider circuit breakers.

---

*Architecture analysis: 2026-05-16*
*Update when major patterns change*
