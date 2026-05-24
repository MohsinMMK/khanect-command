# Code Context: Khanect Command Repo Audit

## Files Retrieved

### Documentation
1. `docs/product/PRD.md` (full) - MVP PRD v0.6, all feature goals, architecture baseline, phases, acceptance criteria
2. `docs/architecture/reliability-hardening-plan.md` (lines 1-100) - Outbox, idempotency, circuit breakers, backpressure design
3. `docs/architecture/dependency-audit-may-2026.md` (lines 1-60) - Verified dependency stack for CPU-only VPS
4. `docs/architecture/khanect-canvas-engine.md` (lines 1-60) - Excalidraw adapter decision for Phase 22 Canvas

### Backend (Django `apps/api/`)
5. `apps/api/core/models.py` (557 lines) - **ALL models**: Workspace, Meeting, TranscriptSegment, AudioChunk, GeneratedArtifact, CanvasScene, MeetingDecision, ActionItem, MeetingCommand, MeetingSummary, ResearchTask, ResearchResult, WorkflowRun, ToolCall, ApprovalRequest, MemoryProposal, IdempotencyKey, OutboxEvent, JobRun, ProviderCredential, ProviderHealth
6. `apps/api/core/views.py` (902 lines) - REST viewsets + auth views + status endpoint
7. `apps/api/core/serializers.py` (435 lines) - DRF serializers for all models
8. `apps/api/core/services.py` (693 lines) - Service layer: emit_event, create_transcript_segment, request_summary_update, request_artifact, request_research_search, request_agentic_workflow, idempotency helpers, etc.
9. `apps/api/core/tasks.py` (1048 lines) - Celery tasks: stt_transcribe, run_summary, run_command, run_agentic_workflow, run_research, run_artifact, dispatch_outbox_events, canvas_scene_persist, provider_health_check, media_retention
10. `apps/api/core/consumers.py` (78 lines) - WebSocket MeetingConsumer with ws://ws/meetings/<uuid>/
11. `apps/api/core/routing.py` - WebSocket routing map
12. `apps/api/core/urls.py` - REST router with 12 ViewSets + auth/status endpoints
13. `apps/api/core/commands.py` - Deterministic command classifier (summary, research, artifact, canvas, agentic workflow intents)
14. `apps/api/core/artifacts.py` (241+ lines) - Mermaid, chart, PPTX generators + Canvas scene builder
15. `apps/api/core/agentic.py` - Agno workflow adapter with 5 workflow types (war_room, future_simulation, stakeholder_panel, memory_mint, artifact_pack)
16. `apps/api/core/summaries.py` - LLM prompt builder + local deterministic fallback
17. `apps/api/core/knowledge.py` - FastEmbed + pgvector chunking/retrieval + pre-meeting brief
18. `apps/api/core/llm.py` - OllamaGenerationClient (bounded HTTP client)
19. `apps/api/core/providers.py` - Provider interfaces: FasterWhisper, Ollama, OpenAI, SearXNG
20. `apps/api/core/provider_health.py` - Circuit breaker + health tracking
21. `apps/api/core/outbox.py` - Durable outbox dispatch with retry delays
22. `apps/api/core/jobs.py` - JobRun state machine (start/succeed/fail/dead_letter) with stale-running detection
23. `apps/api/core/search.py` - SearXNG search client
24. `apps/api/core/status.py` - System status: DB, Redis, worker, provider health, jobs, outbox
25. `apps/api/core/secrets.py` - BYOK encryption/decryption (cryptography)
26. `apps/api/core/middleware.py` - RequestLoggingMiddleware + IdempotencyMiddleware
27. `apps/api/core/logging.py` - Structured logging helpers
28. `apps/api/core/diarization.py` - Speaker diarization placeholder
29. `apps/api/config/settings.py` (251 lines) - Django settings with env helpers
30. `apps/api/config/celery.py` - Celery app config
31. `apps/api/pyproject.toml` - All Python dependencies pinned

### Frontend (`apps/web/`)
32. `apps/web/src/main.tsx` (1299 lines) - Single-page app: auth, sidebar nav, dashboard, meetings, settings, canvas, help
33. `apps/web/src/api.ts` (616+ lines) - All API types + fetch functions
34. `apps/web/src/meetingReducer.ts` - Meeting state reducer
35. `apps/web/src/meetingSocket.ts` - WebSocket client with reconnect + resync
36. `apps/web/src/components/MeetingDashboard.tsx` - Main meeting workbench (transcript, commands, artifacts, intelligence panels)
37. `apps/web/src/components/TranscriptPanel.tsx` - Transcript display + input
38. `apps/web/src/components/CommandPanel.tsx` - Command input + results
39. `apps/web/src/components/ArtifactPanel.tsx` - Artifact list + status
40. `apps/web/src/components/AgentWarRoomPanel.tsx` - Agentic workflow viewer
41. `apps/web/src/components/JobStatusPanel.tsx` - Job/dead-letter status
42. `apps/web/src/components/ActivityFeed.tsx` - Real-time event feed
43. `apps/web/src/components/MeetingMemorySearch.tsx` - Search across meeting data
44. `apps/web/src/components/MeetingList.tsx` - Meeting list sidebar
45. `apps/web/src/canvas/` - 25 files: KhanectCanvasWorkspace, CanvasEngineHost (Excalidraw), canvasTypes, smartLayout, mermaidToCanvas, aiSceneToCanvas, canvasExports, templates, etc.
46. `apps/web/package.json` - All frontend dependencies (React 19, Vite 8, shadcn 4, Base UI, Excalidraw, Mermaid, Recharts)

### Infrastructure
47. `infra/docker/compose.prod.yml` - Production Compose: db, redis, api, worker, web with resource limits
48. `infra/docker/compose.local.yml` - Local dev Compose variant
49. `infra/docker/api.Dockerfile` - API Dockerfile
50. `infra/docker/web.Dockerfile` - Web Dockerfile
51. `.github/workflows/api-regression.yml` - CI: makemigrations check, migrate, ruff, pytest
52. `.github/workflows/web-canvas-smoke.yml` - CI: vitest, canvas e2e smoke (Playwright), build

### Scripts
53. `scripts/check-local.sh` - Local env check
54. `scripts/vps-backup.sh` - VPS backup script
55. `scripts/public-exposure-preflight.sh` - Public exposure safety checks
56. `scripts/release-gate-smoke.py` - Release gate smoke tests
57. `scripts/provider-benchmark.py` - Provider benchmark tool

### Tests
58. `apps/api/core/tests/` - 26 test files covering: auth, workspaces, transcripts, commands, summaries, agentic workflows, intelligence, artifacts, canvas scenes, outbox, idempotency, provider health, rate limiting, structured logging, media retention, prod env validation, beta readiness
59. `apps/web/src/components/*.test.tsx` - 7 component tests
60. `apps/web/src/canvas/*.test.ts(x)` - 10 canvas unit tests
61. `apps/web/src/meetingReducer.test.ts` - Reducer test
62. `apps/web/src/meetingSocket.test.ts` - WebSocket test
63. `apps/web/src/phase12-smoke.test.ts` - Integration smoke test
64. `apps/web/e2e/canvas-smoke.mjs` - Playwright canvas E2E smoke

### Operations Docs
65. `docs/operations/` - 27 docs: deployment runbook, provider recovery, backup/restore, release gate, security checklist, rate limits, beta readiness, etc.

---

## Architecture Summary

**Monorepo shape**: Single Django app (`core`) serving all backend needs + single React SPA for frontend. PRD calls for modular Django apps (accounts, workspaces, meetings, transcripts, etc.) but actual implementation is one monolithic `core` app with 35 files in one directory.

**Data flow**: Frontend → REST API → Service layer → Models + Outbox events → Celery tasks (STT/LLM/research/artifacts/outbox/maintenance queues) → Providers (faster-whisper, Ollama, SearXNG, OpenAI BYOK, FastEmbed)

**Realtime flow**: Django View → `emit_event()` → OutboxEvent + `publish_event_after_commit()` → Channels group_send → MeetingConsumer → WebSocket to frontend. Durable dispatcher task retries missed events.

**Key design patterns**:
- Idempotency: middleware checks `Idempotency-Key` header, scoped by user+workspace+method+path, prevents duplicate domain rows/jobs/outbox events
- Outbox: transactional event creation, async broadcast, retry with exponential backoff, dead-letter after 10 attempts
- Job state machine: queued → running → succeeded/failed → dead_letter, with stale-running detection
- Provider abstraction: STT/LLM/search/embeddings all through provider classes with circuit breakers
- Command classification: deterministic keyword-based classifier (no LLM needed) routes to summary/research/artifact/agentic workflow tasks
- Local-first AI: deterministic `build_local_summary()`, `build_mermaid()`, `build_pptx_outline()` fallbacks when LLM disabled

---

## What's Implemented vs Planned

### ✅ Implemented (PRD Phase 1-6 coverage)
| Feature | Status | Key Files |
|---|---|---|
| Workspace CRUD | ✅ | models.py:18, views.py:170 |
| User auth (session cookie) | ✅ | views.py:200-290 |
| Meeting CRUD + lifecycle | ✅ | models.py:57, views.py:300 |
| Transcript segment ingestion | ✅ | models.py:73, services.py:create_transcript_segment |
| Audio chunk storage + STT | ✅ | models.py:109, tasks.py:stt_transcribe |
| Context document upload + parsing | ✅ | models.py:89, UploadedContext |
| pgvector chunking + embedding | ✅ | knowledge.py, ContextChunk model |
| Pre-meeting brief generation | ✅ | knowledge.py:build_pre_meeting_brief |
| WebSocket realtime (meeting scope) | ✅ | consumers.py, routing.py |
| Command classification + routing | ✅ | commands.py:classify_command |
| Summary generation (LLM + local fallback) | ✅ | summaries.py, tasks.py:run_summary |
| Research task + results | ✅ | models.py:250, tasks.py:run_research |
| Artifact generation (Mermaid/chart/PPTX) | ✅ | artifacts.py, tasks.py:run_artifact |
| Canvas scenes (Excalidraw adapter) | ✅ | canvas/ directory, CanvasScene model |
| Agentic workflows (5 types) | ✅ | agentic.py, tasks.py:run_agentic_workflow |
| Approval requests + memory proposals | ✅ | models.py:300-340 |
| Outbox event system | ✅ | models.py:OutboxEvent, outbox.py |
| Idempotency keys | ✅ | middleware.py:IdempotencyMiddleware |
| JobRun state machine | ✅ | models.py:JobRun, jobs.py |
| Provider health + circuit breakers | ✅ | provider_health.py |
| Celery queue separation | ✅ | compose: 7 queues |
| BYOK OpenAI provider + encryption | ✅ | secrets.py, ProviderCredential model |
| System health + readiness endpoint | ✅ | status.py, views.py:system_status |
| Structured logging | ✅ | logging.py, middleware.py |
| Rate limiting (auth + API) | ✅ | views.py (throttle classes) |
| Media retention command | ✅ | management/commands/media_retention.py |
| Production env validation | ✅ | management/commands/validate_production_env.py |
| Docker Compose (prod + local) | ✅ | compose.prod.yml, compose.local.yml |
| CI: API regression (pytest + ruff) | ✅ | .github/workflows/api-regression.yml |
| CI: Web smoke (vitest + Playwright + build) | ✅ | .github/workflows/web-canvas-smoke.yml |

### ❌ Gaps vs PRD
| Feature | Status | Notes |
|---|---|---|
| Separate Django apps (not monolithic core) | ❌ Not done | PRD calls for accounts/, workspaces/, meetings/, transcripts/, context_docs/, knowledge/, agents/, workflows/, research/, artifacts/, realtime/ - all in single `core` app |
| `packages/shared/` schemas/contracts | ❌ Not done | No shared types between API and web |
| Microphone streaming (real audio) | ❌ Not done | Current dev uses manual transcript text + browser audio chunk upload. No browser `getUserMedia` integration |
| Live speaker diarization | ❌ Placeholder | `diarization.py` exists but is stub |
| Zoom/Meet bot integration | ❌ Non-goal | Explicitly non-MVP |
| S3-compatible object storage | ❌ Not done | Uses local filesystem |
| `DurableMemory` model (cross-meeting) | ❌ Missing | Only `MemoryProposal` (requires approval), no active durable memory store |
| JWT auth option | ❌ Not done | Session cookie only |
| Speaker profile model | ❌ Missing | PRD listed but not implemented |
| MeetingTopic model | ❌ Missing | Not implemented |
| SystemEvent model | ❌ Missing | Reliability plan required it |
| UsageEvent model | ❌ Missing | Reliability plan required it |
| ErrorReport model | ❌ Missing | Reliability plan required it |
| Frontend: live microphone audio capture | ❌ Not done | Text paste only |
| Frontend: Mermaid diagram rendering in artifacts | ❌ Not done | Mermaid npm package installed but no inline render shown in ArtifactPanel |
| Frontend: Recharts rendering from artifact JSON | ❌ Not done | Recharts installed but not wired to artifact panel |
| Frontend: PPTX download flow | ❌ Not done | python-pptx installed, generation works, but download button not confirmed |
| `GET /api/meetings/{id}/snapshot/` endpoint | ❌ Missing | WebSocket connect references it (`snapshot_url`), but no view found |
| Event replay on WebSocket reconnect | ⚠️ Partial | Resync hint given but event replay not implemented |
| Backup/restore automated test | ❌ Missing | Runbook exists (`docs/operations/backup-restore-proof.md`) but "no automated restore execution evidence" per status endpoint |
| Per-workspace usage accounting | ❌ Not done | Non-MVP for now |
| Cost tracking for OpenAI BYOK | ❌ Not done | Token tracking not implemented |

---

## Test Coverage Gaps

### Backend Tests (26 files - decent coverage)
Tests exist for: auth, workspaces, transcript, commands, summaries, agentic workflows, canvas scenes, outbox, idempotency, provider health, rate limiting, structured logging, media retention, prod env validation.

**Gaps**:
- No tests for `knowledge.py` (embedding/chunking/RAG retrieval) - critical path
- No tests for `secrets.py` (BYOK encryption) - security-critical
- No tests for `diarization.py` - placeholder anyway
- No tests for `logs.py` (structured logger)
- Minimal integration tests across service boundaries

### Frontend Tests (17 files - good unit, minimal integration)
**Gaps**:
- No tests for `MeetingList.tsx`
- No tests for `JobStatusPanel.tsx` (no test file)
- No test for `MeetingMemorySearch.tsx` (test file exists but need verify coverage)
- No tests for `api.ts` (API client functions)
- No e2e tests besides canvas smoke
- No meeting flow E2E (create workspace → create meeting → add transcript → run command → view output)
- No auth flow E2E (login/logout/session)

### E2E Tests
- Only `e2e/canvas-smoke.mjs` (Playwright - canvas page load + screenshot)
- No Playwright tests for: login flow, meeting CRUD, transcript input, command execution, artifact generation, WebSocket reconnection

---

## Code Quality / Tech Debt Signals

### TODO/FIXME/HACK
- **Zero TODO/FIXME/HACK comments** found across all `.py`, `.ts`, `.tsx` files. Codebase is exceptionally clean.

### console.log
- 1 instance: `apps/web/src/phase12-smoke.test.ts:308` - `console.log('phase12 reducer smoke OK')` (test file, harmless)

### Patterns Observed
1. **Monolithic `core` app**: 35 `.py` files in single directory. PRD planned 11 separate Django apps. Refactoring would be major effort but improve maintainability.
2. **Giant `main.tsx`**: 1299-line single component. Contains auth, routing, sidebar, dashboard, meetings, settings, canvas, help, login page, command palette, and sheet UI. Should be split into route-based components.
3. **No frontend router**: Uses hash-based `window.location.hash` with `useState` and `pushState`. No React Router or TanStack Router. Works but non-standard for SPA.
4. **Deterministic fallbacks everywhere**: Good pattern for CPU-only MVP but all `build_local_*` functions produce hardcoded/simplistic output. Not AI-generated.
5. **Agno pinned to exact version**: `agno==2.6.9` - good restraint on fast-moving framework.
6. **Dependencies tightly pinned**: All Python and JS deps have explicit version ranges - excellent.
7. **Ruff configured** but line length 100 (non-standard, but consistent).
8. **No mypy/pyright type checking** configured for Python. `from __future__ import annotations` used. No static type checker in CI.

---

## Deployment / Monitoring Gaps

### Infrastructure ✅
- Docker Compose with resource limits (cpu/memory on all services)
- Production compose uses localhost-only port binding (127.0.0.1:8000, 127.0.0.1:5173)
- Caddy reverse proxy on VPS (not in repo - on server as systemd service)
- Healthchecks: DB pg_isready, Redis ping, API curl /api/health/

### CI/CD ✅
- 2 GitHub Actions workflows: API regression (pytest + ruff + migration check) + Web smoke (vitest + Playwright + build)
- Path-filtered triggers (only run when relevant code changes)
- 30 min timeout for API, 20 min for web

### Monitoring Gaps
1. **No metrics export**: No Prometheus/Grafana integration despite dependency audit listing it. VPS previously had Grafana/cAdvisor (removed).
2. **No alerting**: No dead-letter alert, no provider-down notification. Status endpoint shows data but nothing triggers on it.
3. **No Sentry/error tracking**: Sentry MCP server referenced in AGENTS.md but not integrated in app code.
4. **No structured logging aggregation**: Structlog emits structured JSON but no collector (ELK/Loki).
5. **Worker heartbeat monitoring**: `check_worker()` uses Celery inspect ping but no regular heartbeat stored/checked.
6. **No automated backup verification**: Backup runbook exists but status reports `"status": "unknown"` for backup_restore_runbook.
7. **No deployment pipeline**: No CD workflow - deployment is manual via SSH + docker compose.

---

## Top 5 Refinement Opportunities

### 1. Split Monolithic `core` App into PRD-Aligned Django Apps
PRD calls for 11 separate apps (`accounts`, `workspaces`, `meetings`, `transcripts`, `context_docs`, `knowledge`, `agents`, `workflows`, `research`, `artifacts`, `realtime`). Current single `core` app with 557-line `models.py`, 902-line `views.py`, 693-line `services.py`, 1048-line `tasks.py` will become unmaintainable. Priority: extract `accounts` + `workspaces` first (least coupled), then `transcripts`, then `artifacts`.

### 2. Add Missing Models (Reliability Plan Gap)
PRD + reliability plan require `SystemEvent`, `UsageEvent`, `ErrorReport`, and `DurableMemory` models. These are explicitly listed in the reliability hardening plan as required. Currently only `MemoryProposal` (pending-approval) exists - no active durable memory store.

### 3. Frontend Route Architecture + Component Decomposition
`main.tsx` (1299 lines) contains all routing, auth, and 5+ pages in one component. Should adopt React Router or TanStack Router, split into page components (`DashboardPage`, `MeetingsPage`, `SettingsPage`, `CanvasPage`, `HelpPage`), and extract reusable layout components. This blocks scalable frontend development.

### 4. Wire Artifact Renderers + Download Flow
Mermaid, Recharts, and python-pptx are all installed and backend generation works. But frontend doesn't render Mermaid diagrams inline, doesn't render Recharts from JSON, and PPTX download flow needs verification. This is the core user-facing value proposition - artifacts should be visible, not just status badges.

### 5. Automated Backup Verification + Monitoring Stack
- Add automated restore test to CI or scheduled job (PRD acceptance criteria: "Backup/restore path is tested on staging data")
- Add dead-letter + provider-down alerting (at minimum: log-based alert on dead_letter count > 0)
- Add Sentry integration for error tracking
- Add `/api/meetings/{id}/snapshot/` endpoint (WebSocket references it but view missing)

---

## Start Here
1. `docs/product/PRD.md` - Read sections 8-12 (functional requirements, data model, API, frontend)
2. `apps/api/core/models.py` - All data models (557 lines, comprehensive)
3. `apps/api/core/views.py` + `apps/api/core/urls.py` - All API endpoints
4. `apps/api/core/services.py` - Service layer (how operations connect)
5. `apps/web/src/main.tsx` - Single-page app entry (routing, layout)
6. `apps/web/src/components/MeetingDashboard.tsx` - Main meeting workbench
