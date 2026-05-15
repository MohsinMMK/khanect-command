# Khanect Command Meeting AI

## What This Is

A production-minded real-time AI meeting assistant and workflow automation SaaS. It helps users run meetings with live/near-realtime transcript ingestion, AI research, artifact generation, decision/action extraction, and durable meeting memory.

## Core Value

Never lose meeting context; turn meetings into reliable searchable decisions, actions, research, and artifacts.

## Requirements

### Validated

(None yet - ship to validate.)

### Active

- [ ] Users can create workspaces and meeting sessions.
- [ ] Users can upload pre-meeting context and make it searchable.
- [ ] Users can stream or submit transcript segments.
- [ ] System can process 5-10 second audio chunks on CPU-only VPS.
- [ ] System can extract actions, decisions, summaries, and research tasks.
- [ ] System can generate Mermaid, chart JSON, and PPTX artifacts.
- [ ] WebSocket updates survive reconnect through REST snapshot and event replay.
- [ ] Async jobs are retryable, idempotent, observable, and dead-lettered.
- [ ] MVP deploys safely to Hostinger VPS within resource budget.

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
| Django 5.2 LTS + Python 3.12 | Stable ecosystem and wheel compatibility | Pending |
| PostgreSQL + pgvector | Single durable relational/vector store | Pending |
| Celery + Redis | Reliable async queue on VPS | Pending |
| faster-whisper INT8 CPU | Free local STT within VPS constraints | Pending |
| Ollama small models only | Avoid paid API default while respecting RAM | Pending |
| GSD fine granularity + quality profile | User selected detailed, high-quality execution | Pending |
| Parallel plan execution | User selected parallel, but CPU-heavy tasks remain serialized | Pending |

---
*Last updated: 2026-05-16 after GSD initialization.*
