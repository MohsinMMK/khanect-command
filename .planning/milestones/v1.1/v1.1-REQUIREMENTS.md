# Requirements: v1.1 Product Hardening

**Defined:** 2026-05-16  
**Core Value:** Never lose meeting context; turn meetings into reliable searchable decisions, actions, research, and artifacts.

## v1.1 Requirements

### Auth and Workspace UX

- [x] **AUTHUX-01**: User can sign in, sign out, and see authenticated state in the web app.
- [x] **AUTHUX-02**: User can create and switch workspaces from the web app.
- [x] **AUTHUX-03**: API writes created objects under the active authenticated workspace.
- [x] **AUTHUX-04**: Unauthenticated users cannot access private workspace data.

### Meeting Dashboard

- [x] **MEETUI-01**: User can create, open, and end meetings from the web app.
- [x] **MEETUI-02**: User can submit transcript text manually and see live updates.
- [x] **MEETUI-03**: WebSocket reconnect resyncs meeting snapshot without duplicate events.
- [x] **MEETUI-04**: UI shows meeting timeline, activity feed, job status, and artifact list.

### Provider Integrations

- [x] **PROV-01**: faster-whisper CPU provider transcribes stored audio chunks with concurrency=1.
- [x] **PROV-02**: Ollama provider executes bounded summary/extraction prompts with timeout and circuit breaker.
- [x] **PROV-03**: SearXNG provider performs source-aware research queries with timeout and provider health updates.
- [x] **PROV-04**: Provider failures update `ProviderHealth`, `JobRun`, and user-visible status.

### Meeting Intelligence

- [x] **INTEL-01**: System extracts decisions from transcript segments into durable records or artifact JSON.
- [x] **INTEL-02**: System extracts action items with owner/status/due-date placeholders.
- [x] **INTEL-03**: System generates meeting summary from transcript and context chunks.
- [x] **INTEL-04**: User can request AI command jobs from the meeting UI.

### Observability and Backups

- [x] **OPS11-01**: Logs include request, workspace, meeting, job, and provider context.
- [x] **OPS11-02**: Recurring database backup script exists and is documented for VPS.
- [x] **OPS11-03**: Restore drill can run against temporary database without touching production data.
- [x] **OPS11-04**: Health/status endpoint reports database, Redis, worker, and provider health.

### Public Exposure Readiness

- [x] **PUB-01**: Reverse proxy/domain plan is documented with rollback steps.
- [x] **PUB-02**: Production security checklist covers secrets, allowed hosts, CSRF origins, TLS, and rate limits.
- [x] **PUB-03**: Public exposure remains opt-in and requires explicit user approval.

## v1.2+ Deferred

- **V12-01**: Billing and teams.
- **V12-02**: Native mobile app.
- **V12-03**: GPU/sub-second realtime voice agent.
- **V12-04**: Enterprise SSO.

## Out of Scope

| Feature | Reason |
|---|---|
| Public DNS/proxy changes without approval | User safety boundary |
| Large local LLMs | VPS has no GPU and limited memory |
| Full production billing | Not needed before product validation |

## Traceability

| Requirement Area | Phase | Status |
|---|---|---|
| AUTHUX | Phase 11 | Complete |
| MEETUI | Phase 12 | Complete |
| PROV | Phase 13 | Complete |
| INTEL | Phase 14 | Complete |
| OPS11 | Phase 15 | Complete |
| PUB | Phase 16 | Complete |

**Coverage:** v1.1 requirement groups: 6. Mapped groups: 6. Unmapped: 0.

---
*Requirements defined: 2026-05-16 for v1.1 Product Hardening.*
