# Project State

## Project Reference

See: `.planning/PROJECT.md` (updated 2026-05-16)

**Core value:** Never lose meeting context; turn meetings into reliable searchable decisions, actions, research, and artifacts.  
**Current focus:** Phase 13: Real CPU Provider Integrations

## Current Position

Milestone: v1.1 Product Hardening  
Phase: 13 of 16 (Real CPU Provider Integrations)  
Plan: 4 of 6 in current phase
Status: In progress
Last activity: 2026-05-16 - Completed Phase 13 Ollama and SearXNG async provider integrations with subagents.

Progress: [█████░░░░░] 50% for v1.1

## GSD Configuration

- Granularity: Fine
- Execution: Parallel plan execution where safe
- Git tracking: Yes
- Workflow quality: Quality
- Research: Enabled
- Plan check: Enabled
- Verifier: Enabled
- Nyquist validation: Enabled

## v1.0 Summary

v1.0 MVP Foundation complete and archived. Tag: `v1.0`.

## v1.1 Scope

- Product-grade auth and workspace UX. *(Phase 11 complete.)*
- Real meeting dashboard UX. *(Phase 12 complete.)*
- Real CPU-safe STT/Ollama/SearXNG provider integrations.
- Meeting intelligence workflows for decisions/actions/summaries.
- Observability and recurring backups.
- Public exposure readiness docs only, no public DNS/proxy changes without approval.

## Performance Metrics

**Velocity:**
- v1.1 plans completed: 14
- Average duration: N/A
- Total execution time: N/A

## Accumulated Context

### Decisions

- Use Hostinger VPS resource budget: 2 vCPU, 7.9GB RAM, 96GB disk, no GPU.
- Keep existing VPS services: hermes-agent, agno-app, GitHub runners.
- Deploy new app isolated under `/opt/khanect/infra/meeting-ai`.
- Build reliability primitives before AI features.
- Private VPS deploy complete at `/opt/khanect/infra/meeting-ai`; API/web bound to `127.0.0.1`; public DNS/proxy/firewall untouched.
- Release gate passed locally and on VPS via `scripts/release-gate-smoke.py`.
- v1.1 should improve product usability before public exposure.
- Phase 11 uses Django session auth, CSRF bootstrap endpoint, and server-side active workspace stored in session.
- Phase 12 uses REST snapshots as source of truth plus best-effort local WebSocket event bridge; durable multi-process outbox dispatcher remains future reliability work.
- Phase 13 provider foundation added shared `ProviderHealth` circuit helpers, shared `JobRun` lifecycle helpers, named Celery queues, and optional Redis channel layer configuration.
- Phase 13 audio path stores raw `AudioChunk` files before STT, queues `core.transcribe_audio_chunk` on `stt`, wraps faster-whisper execution with provider/job lifecycle helpers, and writes transcript segments from successful STT results.
- Phase 13 Ollama path uses a bounded non-streaming local generation client, meeting-scoped `/generate/` action, `llm` queue routing, provider health, job lifecycle, and outbox completion/failure events.
- Phase 13 SearXNG path uses a source-aware search adapter, meeting-scoped `/research/` action, `research` queue routing, provider health, job lifecycle, and outbox completion/failure events.

### Pending Todos

- Continue Phase 13 with `13-05`: expand provider timeout/circuit/retry coverage across STT, Ollama, and SearXNG.

### Blockers/Concerns

- CPU-heavy STT/LLM tasks must stay serialized.
- Public proxy/domain exposure still requires explicit approval.
- Secrets remain local `.env`; production secret process needs v1.1 hardening.
- Channels layer defaults to in-memory for local compatibility but can now switch to Redis with `CHANNEL_LAYER_BACKEND=redis`; durable outbox dispatcher is still future work.
- Audio transcription tests mock provider output and verify dependency imports; a real sample-audio/model inference smoke remains for `13-06` because model download/runtime cost should be measured deliberately.
- Ollama and SearXNG tests mock network responses and verify graceful degraded behavior; real local-provider/VPS resource smoke remains for `13-06`.

## Session Continuity

Last session: 2026-05-16  
Stopped at: Phase 13 Ollama and SearXNG async provider integrations complete; next according to GSD is plan/execute 13-05 provider timeout/circuit/retry coverage.
Resume file: `phase13/worker-handoff.md`
