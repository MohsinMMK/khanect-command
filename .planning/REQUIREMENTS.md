# Requirements: Khanect Command Meeting AI

**Defined:** 2026-05-16  
**Core Value:** Never lose meeting context; turn meetings into reliable searchable decisions, actions, research, and artifacts.

## v1 Requirements

### Foundation

- [x] **FOUND-01**: Monorepo contains backend, frontend, shared docs, and Docker infrastructure.
- [x] **FOUND-02**: Local Docker Compose runs PostgreSQL+pgvector, Redis, Django API, Celery worker, and web app.
- [x] **FOUND-03**: Hostinger deploy target is isolated under `/opt/khanect/infra/meeting-ai`.
- [x] **FOUND-04**: Resource limits fit 2 vCPU / 8GB RAM VPS budget.

### Backend Core

- [x] **BACK-01**: Django project uses Python 3.12 and Django 5.2 LTS.
- [x] **BACK-02**: API exposes health, workspace, meeting, transcript, artifact, and job endpoints.
- [x] **BACK-03**: Database includes workspace-scoped authorization on all core objects.
- [x] **BACK-04**: Migrations create pgvector extension and core models.

### Reliability

- [x] **REL-01**: Idempotency keys prevent duplicate commands, uploads, transcript chunks, audio chunks, and artifact jobs.
- [x] **REL-02**: OutboxEvent records drive WebSocket events after database commit.
- [x] **REL-03**: JobRun tracks async task status, attempts, errors, and dead-letter state.
- [x] **REL-04**: ProviderHealth tracks degraded/down state for STT, LLM, search, embedding, and artifact providers.
- [x] **REL-05**: WebSocket reconnect restores state from REST snapshot and applies events idempotently.

### Meeting Workflow

- [x] **MEET-01**: User can create and end a meeting session.
- [x] **MEET-02**: User can submit transcript segments manually or through chunked audio path.
- [x] **MEET-03**: Transcript segments persist with source, timing, revision, and confidence fields.
- [x] **MEET-04**: Meeting summary can regenerate from stored transcript and checkpoints.

### Context and RAG

- [x] **RAG-01**: User can upload Markdown/Text/PDF context documents within size/type limits.
- [x] **RAG-02**: Documents are chunked, embedded with FastEmbed, and stored in pgvector.
- [x] **RAG-03**: Meeting workflows can retrieve relevant context chunks with workspace isolation.

### AI Providers

- [x] **AI-01**: faster-whisper CPU STT supports 5-10 second chunks with retryable AudioChunk storage.
- [x] **AI-02**: Ollama small-model provider supports bounded command/extraction/summary tasks.
- [x] **AI-03**: SearXNG provider supports source-aware research tasks with timeout/fallback.
- [x] **AI-04**: CPU-heavy queues enforce concurrency=1 for STT/LLM workers.

### Artifacts

- [x] **ART-01**: User can request Mermaid diagram generation from meeting context.
- [x] **ART-02**: User can request chart JSON generation for Recharts.
- [x] **ART-03**: User can request PPTX deck generation.
- [x] **ART-04**: Failed artifacts surface error, retry eligibility, and job history in UI.

### Frontend

- [x] **UI-01**: Web app shows live meeting transcript, activity, artifacts, summary, and command input.
- [x] **UI-02**: UI displays queued/processing/ready/failed states honestly.
- [x] **UI-03**: UI can reconnect and resync without duplicate events.
- [x] **UI-04**: UI uses shadcn/Base UI wrappers and remains responsive on slow AI jobs.

### Deployment and Operations

- [x] **OPS-01**: Docker Compose includes memory/resource limits and health checks.
- [x] **OPS-02**: Logs include request ID, workspace ID, meeting ID, job ID, workflow ID, and provider name.
- [ ] **OPS-03**: Backup/restore path is tested on staging data. *(Pending explicit restore-drill approval.)*
- [x] **OPS-04**: Deploy does not disturb existing hermes-agent, agno-app, or GitHub runners.

## v2 Requirements

- **V2-01**: Paid/GPU provider support for sub-second realtime STT/LLM.
- **V2-02**: Enterprise SSO and billing.
- **V2-03**: Native mobile apps.
- **V2-04**: Advanced multi-tenant admin analytics.

## Out of Scope

| Feature | Reason |
|---|---|
| Sub-second realtime voice agent | CPU-only VPS unsuitable |
| Large local LLMs | Exceeds RAM/CPU budget |
| GPU-only STT | No GPU available |
| Public deployment before health checks | Reliability first |

## Traceability

| Requirement Area | Phase | Status |
|---|---|---|
| FOUND | Phase 1 | Partial: local foundation complete; VPS deploy target pending Phase 9 |
| BACK | Phase 2 | Pending |
| REL | Phase 3 | Pending |
| MEET | Phase 4 | Pending |
| RAG | Phase 5 | Pending |
| AI | Phase 6 | Pending |
| ART | Phase 7 | Pending |
| UI | Phase 8 | Pending |
| OPS | Phase 9 | Pending |
| Release | Phase 10 | Pending |

**Coverage:** v1 requirement groups: 10. Mapped groups: 10. Unmapped: 0.

---
*Requirements defined: 2026-05-16.*
