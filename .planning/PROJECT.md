# Khanect Command Meeting AI

## What This Is

A production-minded real-time AI meeting assistant and workflow automation SaaS. It helps users run meetings with live/near-realtime transcript ingestion, AI research, artifact generation, decision/action extraction, and durable meeting memory.

## Core Value

Never lose meeting context; turn meetings into reliable searchable decisions, actions, research, and artifacts.

## Current Milestone: Khanect Canvas v1.3

**Goal:** Build a meeting-aware AI canvas where STT/text commands generate editable diagrams, Mermaid and AI scene objects coexist, images/icons live in the same canvas, and canvases export into docs/slides.

**Current focus:**
- Phase 22 Canvas Shell: add Khanect-branded editable canvas inside the meeting workflow.
- Build phases one by one until all v1.3 canvas features are complete.
- Keep production beta reliability rules: data first, events second, AI third, UI always honest.
- Keep future DNS/proxy/firewall/TLS/Caddy/Compose/provider mutations approval-gated.

## Requirements

### Validated

- ✓ Users can create workspaces and meeting sessions through API scaffold - v1.0 smoke tests.
- ✓ Users can upload pre-meeting context and make it searchable - v1.0 smoke tests.
- ✓ Users can submit transcript segments - v1.0 smoke tests.
- ✓ System can generate Mermaid, chart JSON, and PPTX-outline artifacts - v1.0 smoke tests.
- ✓ WebSocket connections can reconnect - v1.0 release gate.
- ✓ Async jobs are retryable, observable, and can dead-letter - v1.0 release gate.
- ✓ MVP deploys safely to Hostinger VPS within resource budget - v1.0 private deploy.

### Validated in v1.1

- ✓ Product-grade auth and workspace UX.
- ✓ Meeting dashboard UX for create/open/end, transcript entry, activity, jobs, artifacts, and reconnect snapshots.
- ✓ Real STT integration for CPU audio chunks with raw chunk storage and serialized worker routing.
- ✓ Bounded Ollama/search provider integrations with provider health, circuit breakers, and visible degraded status.
- ✓ Meeting command UX for actions, decisions, summaries, research, and artifact jobs.
- ✓ Structured logs, `/api/status/`, VPS DB backup script, and release-gate restore drill.
- ✓ Public exposure readiness docs, security checklist, env validator, and approval packet.

### Active

- [x] v1.2 Production Beta Readiness: complete.
- [x] Public beta exposure for `command.khanect.com`: approved and executed after explicit approval.
- [ ] v1.3 Khanect Canvas: complete 12 detailed phases from Canvas Shell through Exports and Docs.
- [ ] Phase 22 Canvas Shell: add meeting-integrated Khanect-branded editable canvas.
- [ ] Production beta readiness caveats: classify/resolve historical dead letters, unpublished outbox rows, and durable backup evidence status.
- [ ] Live Ollama/SearXNG deployment remains deferred unless separately approved; honest degraded beta mode is the current default.

### Validated in v1.2

- ✓ Frontend dependency pins and reproducible build/test commands.
- ✓ Frontend Vitest/React Testing Library coverage for reducer, WebSocket reconnect, command panel, and meeting dashboard flows.
- ✓ Backend critical regression coverage inventory and regression suite documentation.
- ✓ Local/release gate scripts now emit clearer named pass/fail checks.
- ✓ Backup/restore proof runbooks and evidence templates for disposable restore validation.
- ✓ Media/audio retention policy and dry-run-first cleanup command.
- ✓ Durable outbox dispatcher with Celery `outbox` queue and `/api/status/` outbox signals.
- ✓ Beta operations readiness docs and release-gate readiness summary.
- ✓ Honest-degraded provider runtime mode with CPU-only operating limits.
- ✓ Provider benchmark tooling and evidence template for approved VPS validation.
- ✓ Provider failure/recovery tests and operations docs.
- ✓ Demo readiness docs with degraded-mode/no-go criteria.
- ✓ Meeting memory search across transcript, decisions, actions, summary, artifacts, and commands.
- ✓ Artifact preview/copy/download guidance with honest unavailable states.
- ✓ Command UX guidance for examples, status, failures, CPU-only latency, and degraded providers.
- ✓ Beta user guide and operator support guide.
- ✓ Public exposure approval packet updated with v1.2 evidence.
- ✓ App-level abuse throttles added before exposure.
- ✓ Public exposure dry-run/rollback docs and preflight script staged.
- ✓ Public exposure decision was later updated to EXECUTED after explicit user approval for `command.khanect.com`.
- ✓ Production beta acceptance verified public `/` HTTP 200, `/api/health/` HTTP 200, `/api/status/` HTTP 403, release gate PASS, and browser QA of Agent War Room workflow/approval rejection/refresh/mobile behavior.

### Out of Scope

- Sub-second voice-agent realtime UX - VPS has no GPU and limited CPU.
- Large local models - memory/CPU unsuitable for MVP.
- Paid API dependency as default - user prefers free/open-source stack.
- Mobile native app - web-first MVP.
- Complex enterprise SSO/billing - after core product validation.

## Context

- PRD: `docs/product/PRD.md` v0.6.
- Dependency audit: `docs/architecture/dependency-audit-may-2026.md`.
- Reliability plan: `docs/architecture/reliability-hardening-plan.md`.
- VPS: Hostinger KVM 2, 2 vCPU, 7.9GB RAM, 96GB disk, no GPU.
- VPS current available capacity: ~6GB RAM, ~62GB disk free.
- Existing VPS kept services: hermes-agent, agno-app, GitHub runners.

## Constraints

- **Compute**: 2 vCPU / 8GB RAM / no GPU - one CPU-heavy AI job at a time.
- **Memory**: reserve 1.5GB for OS/runners; app stack max ~4.5GB.
- **Disk**: keep under 70GB used; rotate logs/audio chunks.
- **Reliability**: outbox, idempotency, JobRun, ProviderHealth built early.
- **Deployment**: active beta app path `/opt/khanect/projects/command`; static frontend served from `/opt/khanect/public/command.khanect.com/dist`; Compose project `khanect-command`.
- **Security**: ask before destructive VPS/DNS/billing/firewall changes.

## Key Decisions

| Decision | Rationale | Outcome |
|---|---|---|
| Django 5.2 LTS + Python 3.12 | Stable ecosystem and wheel compatibility | ✓ Good |
| PostgreSQL + pgvector | Single durable relational/vector store | ✓ Good |
| Celery + Redis | Reliable async queue on VPS | ✓ Good |
| faster-whisper INT8 CPU | Free local STT within VPS constraints | ✓ Integrated behind queued CPU-safe path |
| Ollama small models only | Avoid paid API default while respecting RAM | ✓ Integrated with bounded calls and degradation |
| GSD fine granularity + quality profile | User selected detailed, high-quality execution | ✓ Good |
| Parallel plan execution | User selected parallel, but CPU-heavy tasks remain serialized | ✓ Good |
| v1.2 combined scope | User selected all directions: production readiness, public exposure path, product features, stabilization | ✓ Complete |
| Bounded public beta exposure | User approved `command.khanect.com` after approval packet; Caddy serves frontend and proxies API/WebSocket while app ports stay localhost-only | ✓ Live |
| Khanect Canvas direction | Build meeting-native canvas inspired by Excalidraw/draw.io/Miro/FigJam/Eraser capabilities while respecting open-source license/attribution requirements and using distinct Khanect UX | - Pending |
| Mixed source canvas model | Mermaid source and AI-generated structured scene objects must both render/edit in the same canvas scene | - Pending |
| Canvas feature plan | Implement v1.3 as 12 detailed phases one by one: shell, persistence, core tools, Mermaid, AI scene, images, libraries, STT command, evidence, layout/connectors, review widgets, exports/docs | - Pending |

---
## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition**:
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone**:
1. Full review of all sections
2. Core Value check - still the right priority?
3. Audit Out of Scope - reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-05-18 after Khanect Canvas v1.3 milestone definition.*
