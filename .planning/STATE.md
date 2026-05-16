# Project State

## Project Reference

See: `.planning/PROJECT.md` (updated 2026-05-16)

**Core value:** Never lose meeting context; turn meetings into reliable searchable decisions, actions, research, and artifacts.  
**Current focus:** v1.1 complete; next milestone/scope TBD

## Current Position

Milestone: v1.1 Product Hardening  
Phase: 16 of 16 (Public Exposure Readiness)
Plan: 3 of 3 in current phase
Status: v1.1 complete; public exposure not approved
Last activity: 2026-05-16 - Completed Phase 16 16-03 public exposure approval packet. No public exposure changes made.

Progress: [██████████] 100% for v1.1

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
- Real CPU-safe STT/Ollama/SearXNG provider integrations. *(Phase 13 complete.)*
- Meeting intelligence workflows for decisions/actions/summaries. *(Phase 14 complete.)*
- Observability and recurring backups.
- Public exposure readiness docs only, no public DNS/proxy changes without approval.

## Performance Metrics

**Velocity:**
- v1.1 plans completed: 28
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
- Phase 13 13-05 added bounded provider retries, configurable circuit thresholds/cooldowns, STT task time limits, and CPU-safe STT retry default of 0.
- Phase 13 13-06 deployed current code to private VPS, ran 31 DB-backed provider tests OK, confirmed faster-whisper tiny.en CPU INT8 import + real silent-audio inference OK in 5.90s, confirmed Ollama/SearXNG gracefully degrade when backing services are absent, verified worker queues, and passed release gate.
- Phase 14 14-01 added durable `MeetingDecision` and `ActionItem` records, create APIs, snapshot fields, outbox events, frontend snapshot/live event reducer support, and focused backend/frontend tests.
- Phase 14 14-02 added durable `MeetingSummary` checkpoints, transcript-threshold and manual summary queueing, bounded transcript/context prompt construction, Ollama summary task with provider health, snapshot/live-event reducer support, and focused backend/frontend tests.
- Phase 14 14-03 added durable `MeetingCommand` records, command endpoint/list/snapshot fields, deterministic command router, async command task on `llm`, command outbox events, idempotency in-flight hardening, frontend reducer command support, and focused backend/frontend tests.
- Phase 14 14-04 added frontend command UX, command submit/list refresh, honest queued/failed display, typed command source, and validation on VPS.
- Phase 14 14-05 added backend intelligence workflow tests, frontend command reducer smoke coverage, fixed failed command `command_type` persistence, and passed VPS validation.
- Phase 15 15-01 added structured JSON request/job/provider/task logs, request IDs, safe error redaction, release-gate JSON log handling, and passed VPS validation.
- Phase 15 15-02 added `/api/status/` readiness with DB/Redis/worker/provider/job summaries, kept `/api/health/` lightweight, updated release gate, and passed VPS validation.
- Phase 15 15-03 added VPS PostgreSQL backup script, checksum/metadata/catalog verification, backup/timer docs, and passed approved one-shot VPS backup validation.
- Phase 15 15-04 hardened release-gate restore drill around backup artifacts, checksum/metadata/catalog verification, unique temp DB restore, cleanup checks, and passed approved VPS validation.
- Phase 16 16-01 documented reverse proxy/domain/TLS public exposure plan with approval gates and rollback; no public DNS/proxy/firewall/Compose binding changes were made.
- Phase 16 16-02 added production security checklist, env-driven security settings, `validate_production_env` command, tests, and passed approved VPS validation; no public exposure changes were made.
- Phase 16 16-03 added public exposure approval packet with decision table, evidence checklist, action authorization matrix, risk register, and rollback summary; no public exposure changes were made.

### Pending Todos

- v1.1 implementation complete. Public exposure remains not approved until explicit approval packet acceptance.

### Blockers/Concerns

- CPU-heavy STT/LLM tasks must stay serialized.
- Public proxy/domain exposure still requires explicit approval.
- Secrets remain local `.env`; production secret process is documented and validated, but real public exposure secrets must be reviewed before launch.
- Channels layer defaults to in-memory for local compatibility but can now switch to Redis with `CHANNEL_LAYER_BACKEND=redis`; durable outbox dispatcher is still future work.
- Phase 13 VPS smoke did not run live Ollama/SearXNG services because they are not deployed in the private stack; adapters degraded safely on DNS failures. Add actual local-provider services later before user-facing AI demos.
- VPS deploy recreated API/worker and DB containers; DB volume persisted and release gate passed after migration.

## Session Continuity

Last session: 2026-05-16  
Stopped at: Phase 16 `16-03` complete. v1.1 implementation is complete. Public exposure remains not approved; no DNS/proxy/firewall/TLS/Compose public binding changes should occur without explicit packet approval.
Resume file: `docs/history/v1.1/phase16/worker-handoff-16-03.md`
