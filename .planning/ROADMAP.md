# Roadmap: v1.1 Product Hardening

## Overview

v1.1 turns the private v1.0 scaffold into a usable product slice. Work continues from phase 11 to preserve milestone history: auth/workspace UX first, meeting dashboard next, then real providers, meeting intelligence, ops hardening, and public exposure readiness.

## Phases

- [x] **Phase 11: Auth and Workspace UX** - Make login/session/workspace flows usable from web app.
- [x] **Phase 12: Meeting Dashboard UX** - Build real meeting page with transcript, activity, jobs, and artifacts.
- [x] **Phase 13: Real CPU Provider Integrations** - Wire faster-whisper, Ollama, and SearXNG behind reliability layer.
- [x] **Phase 14: Meeting Intelligence Workflows** - Extract decisions/actions/summaries and expose command jobs.
- [x] **Phase 15: Observability and Backups** - Add richer health/status, logs, backup automation, restore drill.
- [x] **Phase 16: Public Exposure Readiness** - Prepare proxy/domain/security plan without changing public surface.

## Phase Details

### Phase 11: Auth and Workspace UX
**Goal**: User can authenticate and operate inside an active workspace.  
**Depends on**: v1.0 complete.  
**Requirements**: AUTHUX-01, AUTHUX-02, AUTHUX-03, AUTHUX-04.  
**Success Criteria**:
1. Web app supports sign in/out and authenticated state.
2. Workspace create/switch flow works.
3. API enforces workspace-scoped data access.
**Plans**: 5 plans.
- [x] 11-01: Add auth API/session endpoints and frontend auth state.
- [x] 11-02: Build login/logout UI.
- [x] 11-03: Build workspace create/switch UI.
- [x] 11-04: Enforce authenticated workspace scoping in API.
- [x] 11-05: Add auth/workspace tests and release gate checks.

### Phase 12: Meeting Dashboard UX
**Goal**: User can run a meeting from browser.  
**Depends on**: Phase 11.  
**Requirements**: MEETUI-01, MEETUI-02, MEETUI-03, MEETUI-04.  
**Success Criteria**:
1. Create/open/end meeting from UI.
2. Manual transcript submission streams to UI.
3. Reconnect snapshot avoids duplicate event rendering.
**Plans**: 5 plans.
- [x] 12-01: Build meeting list and create/open/end actions.
- [x] 12-02: Build transcript input and stream panel.
- [x] 12-03: Build activity feed and event reducer.
- [x] 12-04: Build job/artifact status panels.
- [x] 12-05: Add browser smoke tests for meeting flow.

### Phase 13: Real CPU Provider Integrations
**Goal**: Replace provider placeholders with bounded CPU-safe integrations.  
**Depends on**: Phase 12.  
**Requirements**: PROV-01, PROV-02, PROV-03, PROV-04.  
**Success Criteria**:
1. STT audio chunk job runs with concurrency=1.
2. Ollama prompt jobs time out safely and update ProviderHealth.
3. SearXNG queries return source-aware results or graceful degraded status.
**Plans**: 6 plans.
- [x] 13-01: Add provider settings and runtime health checks.
- [x] 13-02: Implement faster-whisper chunk transcribe path.
- [x] 13-03: Implement Ollama generation adapter.
- [x] 13-04: Implement SearXNG search adapter.
- [x] 13-05: Add circuit breaker/timeouts/retry tests.
- [x] 13-06: Add VPS resource smoke for provider jobs.

### Phase 14: Meeting Intelligence Workflows
**Goal**: Transcript becomes summaries, decisions, actions, and command jobs.  
**Depends on**: Phase 13.  
**Requirements**: INTEL-01, INTEL-02, INTEL-03, INTEL-04.  
**Success Criteria**:
1. Decisions/actions are extracted to durable structures or artifact JSON.
2. Summary generation uses transcript and context retrieval.
3. Command jobs run from meeting UI with visible status.
**Plans**: 5 plans.
- [x] 14-01: Add decision/action data structures.
- [x] 14-02: Add summary workflow using transcript + RAG.
- [x] 14-03: Add command job endpoint and queue.
- [x] 14-04: Add frontend command UX.
- [x] 14-05: Add intelligence workflow tests.

### Phase 15: Observability and Backups
**Goal**: Operators can trust, debug, and recover the service.  
**Depends on**: Phase 14.  
**Requirements**: OPS11-01, OPS11-02, OPS11-03, OPS11-04.  
**Success Criteria**:
1. Logs carry useful correlation fields.
2. Backup script and restore drill work on VPS.
3. Status endpoint reports DB/Redis/worker/provider health.
**Plans**: 4 plans.
- [x] 15-01: Add structured request/job/provider logging.
- [x] 15-02: Add enhanced health/status endpoint.
- [x] 15-03: Add VPS backup script and timer docs.
- [x] 15-04: Add restore drill to release gate smoke.

### Phase 16: Public Exposure Readiness
**Goal**: Public launch can be approved safely later.  
**Depends on**: Phase 15.  
**Requirements**: PUB-01, PUB-02, PUB-03.  
**Success Criteria**:
1. Proxy/domain/TLS plan exists with rollback.
2. Security checklist is complete.
3. No public surface changes occur without explicit user approval.
**Plans**: 3 plans.
- [x] 16-01: Document reverse proxy/domain/TLS plan.
- [x] 16-02: Add production security checklist and env validation.
- [x] 16-03: Prepare public exposure approval packet.

## Progress

| Phase | Plans Complete | Status | Completed |
|---|---:|---|---|
| 11. Auth and Workspace UX | 5/5 | Complete | 2026-05-16 |
| 12. Meeting Dashboard UX | 5/5 | Complete | 2026-05-16 |
| 13. Real CPU Provider Integrations | 6/6 | Complete | 2026-05-16 |
| 14. Meeting Intelligence Workflows | 5/5 | Complete | 2026-05-16 |
| 15. Observability and Backups | 4/4 | Complete | 2026-05-16 |
| 16. Public Exposure Readiness | 3/3 | Complete | 2026-05-16 |

---
*Roadmap initialized: 2026-05-16 for v1.1 Product Hardening.*
