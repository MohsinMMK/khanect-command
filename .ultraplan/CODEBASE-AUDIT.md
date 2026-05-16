# Codebase Audit: Khanect Command Robustness Pass

Date: 2026-05-16

## Current State

The repo is a working private MVP foundation, not just a scaffold.

Completed and verified locally:

- Django session auth and workspace ownership.
- Workspace-scoped meeting create/list/end/snapshot.
- Manual transcript segment ingestion.
- REST snapshot source of truth for meeting dashboard.
- Best-effort local WebSocket notifications.
- Artifact placeholder jobs for Mermaid, chart JSON, and PPTX outline.
- Idempotency middleware for repeated mutating requests.
- Job failure/dead-letter visibility.
- Release-gate smoke with backup/restore drill.

Validation run in this audit:

- `docker compose -f infra/docker/compose.local.yml config --quiet` passed.
- `docker compose -f infra/docker/compose.prod.yml config --quiet` passed.
- `docker compose -f infra/docker/compose.local.yml exec -T api python manage.py test core.tests.test_auth_workspace core.tests.test_meeting_dashboard -v 1` passed: 13 tests.
- `docker compose -f infra/docker/compose.local.yml exec -T api python manage.py makemigrations --check --dry-run` passed: no changes detected.
- `docker compose -f infra/docker/compose.local.yml exec -T web npm run build` passed.
- `docker compose -f infra/docker/compose.local.yml exec -T web npm run test:phase12` passed.
- `python scripts/release-gate-smoke.py --compose-file infra/docker/compose.local.yml` passed.

## Main Robustness Gaps

### 1. Provider integrations are still placeholders

`apps/api/core/providers.py` does not yet run real STT, Ollama, or SearXNG work. The roadmap correctly marks Phase 13 as next. This is the most important product-completion gap because the current app can run meetings and show jobs, but it cannot yet transcribe audio or generate intelligence from real local providers.

Needed:

- faster-whisper CPU transcription task from stored `AudioChunk`.
- Ollama adapter with strict timeout, token limits, and circuit breaker.
- SearXNG adapter with source-aware results and degraded state.
- Provider calls must update both `ProviderHealth` and `JobRun`.

### 2. WebSocket delivery is local/best-effort, not production durable

The code stores `OutboxEvent` rows, which is good, but publishing is currently an in-process `transaction.on_commit()` bridge. The settings use `InMemoryChannelLayer`, so this is not reliable across API/worker processes or multiple containers.

Needed:

- Redis channel layer in non-test/local-prod runtime.
- Dedicated outbox dispatcher worker using the `outbox` queue.
- Event status fields that clearly separate pending/sent/failed/dead-letter.
- Replay endpoint or snapshot cursor support based on last seen event ID.

### 3. Context ingestion is lexical, not RAG

Uploaded context is stored and chunked, but embeddings are not generated yet. `retrieve_context()` uses simple term counts. That is acceptable for early smoke, but it is not the PRD's searchable meeting memory.

Needed:

- FastEmbed integration with `bge-small-en-v1.5`.
- Vector search through pgvector.
- Chunk source metadata and retrieval scoring.
- Pre-meeting brief generation after ingestion.

### 4. Audio path is model-only, not workflow-ready

`AudioChunk` exists, which is the correct data-first primitive, but there is no API/upload path that stores raw chunks and queues STT. Manual transcript is the only real input path today.

Needed:

- Audio chunk upload endpoint with idempotency key.
- File validation and storage policy.
- STT Celery queue with concurrency 1.
- Transcript segment creation from STT result, with source `audio_chunk`.

### 5. Job lifecycle is too thin for real AI work

`JobRun` tracks status and attempts, but real retries, backoff, queue names, cancellation, and dead-letter workflows are not implemented as a general service. Current artifact jobs work because they are simple local templates.

Needed:

- Shared job runner helpers for queued/running/succeeded/failed/dead-letter transitions.
- Queue routing for `stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`.
- Retry policy by job type.
- Operator-visible job error detail and retry action.

### 6. Idempotency is useful but not concurrency-safe enough

The middleware replays completed JSON responses and rejects mismatched duplicate bodies. It does not yet fully lock in-flight same-key requests, so concurrent duplicates can still race at product scale.

Needed:

- In-flight lock state with timeout.
- 409 or 202 behavior for active same-key request.
- Tests for simultaneous same-key writes.

### 7. Production configuration needs hardening before public exposure

The app is intentionally private and localhost-bound. Before public exposure, production settings need explicit validation.

Needed:

- Fail startup if `DJANGO_SECRET_KEY` is default in production.
- `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, strict `ALLOWED_HOSTS`, trusted origins.
- Rate limits for login and mutating endpoints.
- Logging with request/workspace/meeting/job/provider correlation.

### 8. Dependency pinning is loose on frontend

The frontend uses `"latest"` for core packages. It built today, but this is a reproducibility risk for a VPS MVP.

Needed:

- Pin Vite, TypeScript, React, React DOM, lucide, ws, tsx, and type packages.
- Commit lockfile if absent.
- Keep dependency audit in sync with actual package pins.

## Features Still Needed For MVP

Priority order:

1. Real CPU provider integration: faster-whisper, Ollama, SearXNG.
2. Audio chunk upload and STT transcription into transcript segments.
3. FastEmbed + pgvector context retrieval.
4. Meeting intelligence extraction: decisions, action items, open questions, summaries.
5. Command job endpoint and meeting UI command input.
6. Real artifact generation: Mermaid from transcript/context, chart JSON from extracted data, actual `.pptx` files.
7. Durable outbox dispatcher and Redis channel layer.
8. Observability/status page: DB, Redis, Celery worker, provider health, queue depth.
9. Backup automation and restore drill script for VPS.
10. Public exposure readiness packet: proxy/TLS/domain/security checklist, no live exposure without approval.

## Recommended Next Work

Start Phase 13, but split it carefully:

1. Add provider settings and provider health service first.
2. Add the generic job runner and queue routing before individual providers.
3. Implement faster-whisper audio transcription first because it unlocks the core meeting loop.
4. Implement Ollama bounded generation second for summarization/extraction.
5. Implement SearXNG third because research can degrade gracefully without blocking meetings.
6. Add release-gate checks for provider degraded states and CPU/RAM budget.

Do not start with public exposure, advanced UI polish, billing, or large-agent orchestration. The product is still missing the real provider/data pipeline that makes it an AI meeting assistant.

