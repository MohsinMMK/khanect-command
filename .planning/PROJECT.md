# Khanect Command Meeting AI

## What This Is

A production-minded real-time AI meeting assistant and workflow automation SaaS. It helps users run meetings with live/near-realtime transcript ingestion, AI research, artifact generation, decision/action extraction, and durable meeting memory.

## Core Value

Never lose meeting context; turn meetings into reliable searchable decisions, actions, research, and artifacts.

## Requirements

### Validated

- ✓ Users can create workspaces and meeting sessions through API scaffold - v1.0 smoke tests.
- ✓ Users can upload pre-meeting context and make it searchable - v1.0 smoke tests.
- ✓ Users can submit transcript segments - v1.0 smoke tests.
- ✓ System can generate Mermaid, chart JSON, and PPTX-outline artifacts - v1.0 smoke tests.
- ✓ WebSocket connections can reconnect - v1.0 release gate.
- ✓ Async jobs are retryable, observable, and can dead-letter - v1.0 release gate.
- ✓ MVP deploys safely to Hostinger VPS within resource budget - v1.0 private deploy.

### Active

- [ ] Product-grade auth and workspace UX.
- [ ] Real STT integration for 5-10 second CPU audio chunks.
- [ ] Real Ollama/search provider integration.
- [ ] Meeting command UX for actions, decisions, summaries, and research tasks.
- [ ] Public exposure with proxy/domain after explicit approval.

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
- **Deployment**: isolate under `/opt/khanect/infra/meeting-ai`.
- **Security**: ask before destructive VPS/DNS/billing/firewall changes.

## Key Decisions

| Decision | Rationale | Outcome |
|---|---|---|
| Django 5.2 LTS + Python 3.12 | Stable ecosystem and wheel compatibility | ✓ Good |
| PostgreSQL + pgvector | Single durable relational/vector store | ✓ Good |
| Celery + Redis | Reliable async queue on VPS | ✓ Good |
| faster-whisper INT8 CPU | Free local STT within VPS constraints | Pending v1.1 integration |
| Ollama small models only | Avoid paid API default while respecting RAM | Pending v1.1 integration |
| GSD fine granularity + quality profile | User selected detailed, high-quality execution | ✓ Good |
| Parallel plan execution | User selected parallel, but CPU-heavy tasks remain serialized | ✓ Good |

---
*Last updated: 2026-05-16 after v1.0 milestone completion.*
