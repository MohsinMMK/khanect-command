# Roadmap: v1.2 Production Beta Readiness

## Overview

v1.2 moved the completed private v1.1 product slice to a safe production beta. The public beta is live at `https://command.khanect.com/` after explicit approval. Future DNS, proxy, firewall, TLS, Caddy route, VPS service, Compose public-binding, destructive, or provider-runtime changes remain approval-gated.

## Phases

- [x] **Phase 17: Stabilization and Test Confidence** - Pin dependencies, expand frontend tests, and harden release gates.
- [x] **Phase 18: Production Operations Readiness** - Prove restore/media/outbox/readiness operations before beta users.
- [x] **Phase 19: Live Provider Runtime Validation** - Deploy or intentionally stub Ollama/SearXNG and validate CPU-safe provider behavior.
- [x] **Phase 20: Product Beta UX** - Improve search/memory, artifact UX, command guidance, and user/operator docs.
- [x] **Phase 21: Public Exposure Approval Path** - Update approval packet, stage exposure checklist, and execute bounded public beta exposure after explicit approval.

## Phase Details

### Phase 17: Stabilization and Test Confidence
**Goal**: Codebase changes become reproducible and safely testable before beta.  
**Depends on**: v1.1 complete and `.planning/codebase/` map available.  
**Requirements**: STAB-01, STAB-02, STAB-03, STAB-04.  
**Success Criteria**:
1. Frontend dependencies are pinned and lockfile/build remain clean.
2. Frontend auth/workspace/meeting/command/reconnect flows have automated coverage.
3. Backend regression suite and release gate run with clear local/VPS pass-fail evidence.
**Plans**: 4 complete.
- [x] 17-01: Pin frontend dependencies and verify reproducible build.
- [x] 17-02: Add frontend component/browser smoke coverage for core flows.
- [x] 17-03: Run and harden backend regression suite after dependency/config updates.
- [x] 17-04: Improve release gate output and documentation for beta go/no-go.

### Phase 18: Production Operations Readiness
**Goal**: Operators can recover, monitor, and safely retain data before real users.  
**Depends on**: Phase 17.  
**Requirements**: OPS12-01, OPS12-02, OPS12-03, OPS12-04.  
**Success Criteria**:
1. Backup/restore evidence exists for a disposable restore target.
2. Media/audio retention and backup policy is documented and, where practical, automated.
3. Durable outbox dispatcher decision is implemented or explicitly deferred with risk acceptance.
**Plans**: 4 complete.
- [x] 18-01: Run and record backup/restore proof against disposable target.
- [x] 18-02: Define media/audio retention, backup, and cleanup policy.
- [x] 18-03: Implement or formally defer durable multi-process outbox dispatcher.
- [x] 18-04: Extend readiness/status checks for beta operations.

### Phase 19: Live Provider Runtime Validation
**Goal**: AI/search providers behave honestly and safely on the CPU-only VPS.  
**Depends on**: Phase 18.  
**Requirements**: PRODPROV-01, PRODPROV-02, PRODPROV-03, PRODPROV-04.  
**Success Criteria**:
1. Ollama and SearXNG are deployed for beta or explicitly stubbed with degraded UI.
2. STT/LLM/search resource usage is measured under representative load.
3. Provider failure and recovery paths update `ProviderHealth`, `JobRun`, and UI status.
**Plans**: 4 complete.
- [x] 19-01: Decide Ollama/SearXNG beta runtime mode: deploy or honest stub.
- [x] 19-02: Validate faster-whisper/Ollama/SearXNG resource limits on VPS.
- [x] 19-03: Test provider failure/recovery with real or production-like services.
- [x] 19-04: Document provider operating limits and demo readiness.

### Phase 20: Product Beta UX
**Goal**: Beta users can understand, search, and use meeting outputs without operator help.  
**Depends on**: Phase 19.  
**Requirements**: BETA-01, BETA-02, BETA-03, BETA-04.  
**Success Criteria**:
1. Meeting memory/search surfaces transcript, decisions, actions, summaries, and artifacts.
2. Artifact preview/download/copy paths are clear and honest.
3. Command UX explains examples, status, failures, and CPU-only latency constraints.
**Plans**: 4 complete.
- [x] 20-01: Add meeting memory/search UX across transcript and intelligence records.
- [x] 20-02: Improve artifact preview/download/copy UX.
- [x] 20-03: Improve command examples, status, and degraded-provider messaging.
- [x] 20-04: Write beta user/operator documentation.

### Phase 21: Public Exposure Approval Path
**Goal**: Public beta exposure can be approved and executed safely later.  
**Depends on**: Phase 20.  
**Requirements**: PUB12-01, PUB12-02, PUB12-03, PUB12-04.  
**Success Criteria**:
1. Approval packet is current with v1.2 evidence.
2. Rate-limit/auth abuse controls exist before exposure.
3. Proxy/TLS/DNS/firewall checklist and rollback are dry-run validated.
4. No public mutation happens unless user explicitly approves the packet.
**Plans**: 4 complete.
- [x] 21-01: Update public exposure approval packet with v1.2 evidence.
- [x] 21-02: Implement rate-limit/auth abuse controls required for beta.
- [x] 21-03: Dry-run proxy/TLS/DNS/firewall checklist and rollback.
- [x] 21-04: Execute public exposure only if explicit approval is granted. Result: approved follow-up executed for `command.khanect.com`.

## Progress

| Phase | Plans Complete | Status | Completed |
|---|---:|---|---|
| 17. Stabilization and Test Confidence | 4/4 | Complete | 2026-05-16 |
| 18. Production Operations Readiness | 4/4 | Complete | 2026-05-16 |
| 19. Live Provider Runtime Validation | 4/4 | Complete | 2026-05-16 |
| 20. Product Beta UX | 4/4 | Complete | 2026-05-16 |
| 21. Public Exposure Approval Path | 4/4 | Complete; public beta executed after approval | 2026-05-16 |

## Post-Deployment Focus

- Living docs and planning state must match the live deployment path `/opt/khanect/projects/command` and Compose project `khanect-command`.
- Production beta readiness remains honest-degraded for disabled/unmeasured providers.
- Historical release-gate/smoke dead letters and unpublished outbox rows must be either acknowledged as accepted risk or cleaned through a backed-up, approved maintenance path.
- Next feature planning should wait until beta QA evidence and operator status are current.

---
*Roadmap initialized: 2026-05-16 for v1.2 Production Beta Readiness.*
