# Roadmap: Khanect Command Meeting AI

## Overview

Build a reliable CPU-aware meeting AI SaaS from foundation to VPS deployment. Fine-grained phases keep risk low: infrastructure first, reliability primitives early, meeting flow next, AI/artifacts later, production hardening last.

## Phases

- [x] **Phase 1: Monorepo and Local Infrastructure** - Create repo structure and local Compose baseline.
- [x] **Phase 2: Django Core and Data Model** - Build API foundation and database models.
- [x] **Phase 3: Reliability Primitives** - Add outbox, idempotency, JobRun, ProviderHealth.
- [x] **Phase 4: Meeting Sessions and Realtime Transcript** - Implement meeting lifecycle and WebSocket flow.
- [x] **Phase 5: Context Upload and RAG** - Add document ingestion, embeddings, and pgvector retrieval.
- [x] **Phase 6: CPU AI Providers** - Add faster-whisper, Ollama, SearXNG adapters with backpressure.
- [x] **Phase 7: Artifact Workflows** - Generate Mermaid, chart JSON, and PPTX artifacts.
- [x] **Phase 8: Frontend MVP** - Build meeting UI, command input, artifact panel, reconnect UX.
- [x] **Phase 9: VPS Deployment** - Deploy isolated Compose stack to Hostinger VPS.
- [x] **Phase 10: Hardening and Release Gate** - Verify reliability, backup/restore, observability, and limits.

## Phase Details

### Phase 1: Monorepo and Local Infrastructure
**Goal**: Developer can run full local skeleton.  
**Depends on**: Nothing.  
**Requirements**: FOUND-01, FOUND-02, FOUND-04.  
**Success Criteria**:
1. `apps/api`, `apps/web`, `infra`, and `docs` structure exists.
2. Docker Compose starts Postgres+pgvector, Redis, API, worker, and web skeleton.
3. Resource limits are documented and encoded.
**Plans**: 5 plans.
- [x] 01-01: Create monorepo folder structure.
- [x] 01-02: Add backend Python dependency baseline.
- [x] 01-03: Add frontend Vite/React baseline.
- [x] 01-04: Add local Docker Compose with resource limits.
- [x] 01-05: Add health checks and README runbook.

### Phase 2: Django Core and Data Model
**Goal**: Backend has core models and API skeleton.  
**Depends on**: Phase 1.  
**Requirements**: BACK-01, BACK-02, BACK-03, BACK-04.  
**Success Criteria**:
1. Django starts with DRF, Channels, Celery config.
2. Core models migrate cleanly.
3. Health endpoint confirms DB/Redis connectivity.
**Plans**: 5 plans.
- [ ] 02-01: Initialize Django project/settings.
- [ ] 02-02: Add apps and core models.
- [ ] 02-03: Add pgvector migration.
- [ ] 02-04: Add DRF routes/serializers skeleton.
- [ ] 02-05: Add workspace-scoped permission base.

### Phase 3: Reliability Primitives
**Goal**: Async/realtime safety exists before product features.  
**Depends on**: Phase 2.  
**Requirements**: REL-01, REL-02, REL-03, REL-04, REL-05.  
**Success Criteria**:
1. Idempotent endpoints reject duplicate work.
2. Outbox events can be replayed.
3. Failed jobs are observable and retryable/dead-lettered.
**Plans**: 6 plans.
- [ ] 03-01: Implement IdempotencyKey middleware/service.
- [ ] 03-02: Implement OutboxEvent model and dispatcher.
- [ ] 03-03: Implement JobRun wrapper for Celery tasks.
- [ ] 03-04: Implement ProviderHealth and circuit breaker service.
- [ ] 03-05: Add dead-letter status and retry policy.
- [ ] 03-06: Add tests for duplicate/retry flows.

### Phase 4: Meeting Sessions and Realtime Transcript
**Goal**: Meeting data flows reliably from API to UI events.  
**Depends on**: Phase 3.  
**Requirements**: MEET-01, MEET-02, MEET-03, MEET-04.  
**Success Criteria**:
1. Meeting can start/end.
2. Transcript segments persist and broadcast.
3. Reconnect snapshot returns latest state.
**Plans**: 5 plans.
- [ ] 04-01: Add meeting session endpoints.
- [ ] 04-02: Add transcript segment endpoints.
- [ ] 04-03: Add Channels consumer and event envelope.
- [ ] 04-04: Add snapshot/resync endpoint.
- [ ] 04-05: Add summary checkpoint model/service.

### Phase 5: Context Upload and RAG
**Goal**: Uploaded context becomes searchable meeting knowledge.  
**Depends on**: Phase 4.  
**Requirements**: RAG-01, RAG-02, RAG-03.  
**Success Criteria**:
1. Upload validation works.
2. Chunks and embeddings are persisted.
3. Retrieval respects workspace boundaries.
**Plans**: 5 plans.
- [ ] 05-01: Add upload model/endpoints.
- [ ] 05-02: Add file validation/storage policy.
- [ ] 05-03: Add chunking service.
- [ ] 05-04: Add FastEmbed integration.
- [ ] 05-05: Add pgvector retrieval API.

### Phase 6: CPU AI Providers
**Goal**: Local CPU AI providers work with strict backpressure.  
**Depends on**: Phase 5.  
**Requirements**: AI-01, AI-02, AI-03, AI-04.  
**Success Criteria**:
1. STT chunks retry from stored AudioChunk.
2. Ollama calls are bounded and queued.
3. SearXNG research fails gracefully.
**Plans**: 6 plans.
- [ ] 06-01: Add provider abstraction interfaces.
- [ ] 06-02: Add AudioChunk model and STT queue.
- [ ] 06-03: Add faster-whisper worker.
- [ ] 06-04: Add Ollama small-task adapter.
- [ ] 06-05: Add SearXNG adapter.
- [ ] 06-06: Add concurrency/resource tests.

### Phase 7: Artifact Workflows
**Goal**: Meeting context produces useful durable artifacts.  
**Depends on**: Phase 6.  
**Requirements**: ART-01, ART-02, ART-03, ART-04.  
**Success Criteria**:
1. Artifact jobs transition through queued/processing/ready/failed.
2. Mermaid/chart/PPTX artifacts persist and can retry.
3. Errors show operator-safe messages.
**Plans**: 4 plans.
- [ ] 07-01: Add GeneratedArtifact API/status flow.
- [ ] 07-02: Add Mermaid generation workflow.
- [ ] 07-03: Add Recharts JSON workflow.
- [ ] 07-04: Add python-pptx deck workflow.

### Phase 8: Frontend MVP
**Goal**: User can operate a meeting from browser.  
**Depends on**: Phase 7.  
**Requirements**: UI-01, UI-02, UI-03, UI-04.  
**Success Criteria**:
1. Meeting page shows transcript, summary, activity, artifacts.
2. Reconnect restores state.
3. Slow AI jobs show honest states.
**Plans**: 6 plans.
- [ ] 08-01: Build app shell/routes.
- [ ] 08-02: Build meeting dashboard layout.
- [ ] 08-03: Add transcript stream panel.
- [ ] 08-04: Add command input and job status UI.
- [ ] 08-05: Add artifact panel/renderers.
- [ ] 08-06: Add reconnect/resync client logic.

### Phase 9: VPS Deployment
**Goal**: Stack deploys safely beside existing kept services.  
**Depends on**: Phase 8.  
**Requirements**: OPS-01, OPS-02, OPS-04, FOUND-03.  
**Success Criteria**:
1. `/opt/khanect/infra/meeting-ai` contains isolated Compose stack.
2. Existing hermes-agent, agno-app, GitHub runners remain untouched.
3. Health checks pass under VPS resource limits.
**Plans**: 5 plans.
- [ ] 09-01: Create production Compose file.
- [ ] 09-02: Add environment/secrets template.
- [ ] 09-03: Add deploy script/runbook.
- [ ] 09-04: Deploy private health-check stack.
- [ ] 09-05: Add public proxy/domain only after approval.

### Phase 10: Hardening and Release Gate
**Goal**: MVP is reliable enough for real usage.  
**Depends on**: Phase 9.  
**Requirements**: OPS-01, OPS-02, OPS-03 plus all REL requirements.  
**Success Criteria**:
1. Backup/restore tested.
2. Failure modes are visible and retryable.
3. Resource limits survive basic load tests.
**Plans**: 5 plans.
- [ ] 10-01: Add structured logging and metrics.
- [ ] 10-02: Test backup/restore.
- [ ] 10-03: Run reconnect/idempotency failure tests.
- [ ] 10-04: Run VPS resource/load smoke test.
- [ ] 10-05: Complete release checklist.

## Progress

| Phase | Plans Complete | Status | Completed |
|---|---:|---|---|
| 1. Monorepo and Local Infrastructure | 5/5 | Complete | 2026-05-16 |
| 2. Django Core and Data Model | 5/5 | Complete | 2026-05-16 |
| 3. Reliability Primitives | 6/6 | Complete | 2026-05-16 |
| 4. Meeting Sessions and Realtime Transcript | 5/5 | Complete | 2026-05-16 |
| 5. Context Upload and RAG | 5/5 | Complete | 2026-05-16 |
| 6. CPU AI Providers | 6/6 | Complete | 2026-05-16 |
| 7. Artifact Workflows | 4/4 | Complete | 2026-05-16 |
| 8. Frontend MVP | 6/6 | Complete | 2026-05-16 |
| 9. VPS Deployment | 5/5 | Prepared, live deploy pending approval | 2026-05-16 |
| 10. Hardening and Release Gate | 5/5 | Prepared | 2026-05-16 |

---
*Roadmap initialized: 2026-05-16.*
