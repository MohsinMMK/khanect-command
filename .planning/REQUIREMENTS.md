# Requirements: v1.2 Production Beta Readiness

**Defined:** 2026-05-16  
**Core Value:** Never lose meeting context; turn meetings into reliable searchable decisions, actions, research, and artifacts.

## v1.2 Requirements

### Stabilization and Test Confidence

- [x] **STAB-01**: Frontend dependencies are pinned to concrete versions and build reproducibility is verified.
- [x] **STAB-02**: Frontend reducer/component/browser tests cover auth, workspace, meeting dashboard, command UX, and reconnect behavior.
- [x] **STAB-03**: Backend regression tests cover all critical v1.1 flows after dependency/config changes.
- [x] **STAB-04**: Release gate produces clear pass/fail output for local and VPS smoke checks.

### Production Operations

- [x] **OPS12-01**: Backup/restore runbook is verified end-to-end against a disposable restore target and recorded as evidence.
- [x] **OPS12-02**: Media/audio retention and backup policy exists before real user uploads.
- [x] **OPS12-03**: Durable multi-process outbox dispatcher is implemented or explicitly deferred with documented risk.
- [x] **OPS12-04**: Status/readiness checks include enough signals for operator go/no-go before beta.

### Live Provider Runtime

- [x] **PRODPROV-01**: Ollama service is deployed or explicitly stubbed for beta with honest degraded UI.
- [x] **PRODPROV-02**: SearXNG service is deployed or explicitly stubbed for beta with honest degraded UI.
- [x] **PRODPROV-03**: STT/LLM/search concurrency and memory limits are validated on the VPS resource budget.
- [x] **PRODPROV-04**: Provider failure/recovery behavior is tested with real or production-like services.

### Product Beta Features

- [x] **BETA-01**: Meeting memory/search UX lets users find transcript segments, decisions, actions, summaries, and artifacts.
- [x] **BETA-02**: Artifact generation UX supports clear preview/download/copy paths for Mermaid, chart JSON, and PPTX outline.
- [x] **BETA-03**: Command UX offers useful examples and status feedback without promising unavailable provider latency.
- [x] **BETA-04**: Operator/user documentation explains CPU-only limits, degraded states, and safe usage.

### Public Exposure Path

- [x] **PUB12-01**: Public exposure approval packet is reviewed and updated with current deployment evidence.
- [x] **PUB12-02**: Proxy/TLS/DNS/firewall execution checklist is staged; bounded `command.khanect.com` execution occurred only after explicit approval.
- [x] **PUB12-03**: Rate-limit/auth abuse controls are implemented before any public beta exposure.
- [x] **PUB12-04**: Rollback plan is rehearsed or dry-run validated before public exposure; public exposure decision record was updated after approved execution.

## v1.3+ Deferred

- **V13-01**: Billing and teams.
- **V13-02**: Native mobile app.
- **V13-03**: GPU/sub-second realtime voice agent.
- **V13-04**: Enterprise SSO.
- **V13-05**: Paid provider default path.

## Out of Scope

| Feature | Reason |
|---|---|
| Public DNS/proxy/firewall/TLS mutations without explicit approval | User safety boundary |
| Large always-on local LLMs | VPS has no GPU and limited CPU/RAM |
| Sub-second voice-agent UX | MVP target remains 5–10 second chunks |
| Billing/enterprise SSO | Not needed before production beta validation |

## Traceability

| Requirement Area | Planned Phase | Status |
|---|---|---|
| STAB | Phase 17 | Complete |
| OPS12 | Phase 18 | Complete |
| PRODPROV | Phase 19 | Complete |
| BETA | Phase 20 | Complete |
| PUB12 | Phase 21 | Complete; public beta executed after explicit approval |

**Coverage:** v1.2 requirement groups: 5. Planned groups: 5. Unmapped: 0.

---
*Requirements defined: 2026-05-16 for v1.2 Production Beta Readiness.*
