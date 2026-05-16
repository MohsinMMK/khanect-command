# Project State

## Project Reference

See: `.planning/PROJECT.md` (updated 2026-05-16)

**Core value:** Never lose meeting context; turn meetings into reliable searchable decisions, actions, research, and artifacts.  
**Current focus:** v1.2 Production Beta Readiness

## Current Position

Milestone: v1.2 Production Beta Readiness  
Phase: 21 of 21 (Public Exposure Approval Path)
Plan: 4 of 4 complete
Status: v1.2 Production Beta Readiness complete; public exposure not approved/not executed
Last activity: 2026-05-16 - Completed Phase 21 `Public Exposure Approval Path` with updated approval packet, evidence index, abuse throttles, dry-run/rollback docs, and NOT EXECUTED decision record.

Progress: [██████████] 100% for v1.2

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

## v1.1 Summary

v1.1 Product Hardening complete and archived in `docs/history/v1.1/`. Tag: `v1.1`.

Delivered:
- Product-grade auth/session/workspace UX.
- Browser meeting dashboard with transcript, activity, jobs, artifacts, and reconnect snapshot flow.
- CPU-safe faster-whisper/Ollama/SearXNG provider integrations behind reliability primitives.
- Durable meeting intelligence records and command jobs.
- Structured logs, `/api/status/`, VPS backup/restore release gate, public exposure approval docs.

## v1.2 Scope

- Stabilization and test confidence. *(Phase 17 complete.)*
- Production operations readiness. *(Phase 18 complete.)*
- Live provider runtime validation. *(Phase 19 complete.)*
- Product beta UX. *(Phase 20 complete.)*
- Public exposure approval path. *(Phase 21 complete; public mutations not approved/not executed.)*

## Performance Metrics

**Velocity:**
- v1.1 plans completed: 28
- v1.2 plans planned: 20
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
- v1.1 improved product usability before public exposure.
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
- Phase 15 15-02 added `/api/status/` readiness with DB/Redis/worker/provider summaries, kept `/api/health/` lightweight, updated release gate, and passed VPS validation.
- Phase 15 15-03 added VPS PostgreSQL backup script, checksum/metadata/catalog verification, backup/timer docs, and passed approved one-shot VPS backup validation.
- Phase 15 15-04 hardened release-gate restore drill around backup artifacts, checksum/metadata/catalog verification, unique temp DB restore, cleanup checks, and passed approved VPS validation.
- Phase 16 16-01 documented reverse proxy/domain/TLS public exposure plan with approval gates and rollback; no public DNS/proxy/firewall/Compose binding changes were made.
- Phase 16 16-02 added production security checklist, env-driven security settings, `validate_production_env` command, tests, and passed approved VPS validation; no public exposure changes were made.
- Phase 16 16-03 added public exposure approval packet with decision table, evidence checklist, action authorization matrix, risk register, and rollback summary; no public exposure changes were made.
- v1.2 scope selected as all directions: production readiness, public exposure path, product features, and stabilization.
- Public exposure remains approval-gated: no DNS/proxy/firewall/TLS/Compose public binding changes without explicit approval packet acceptance.

### Pending Todos

- v1.2 complete. Next step: review public exposure approval packet or start v1.3 planning.
- Do not execute public exposure changes until explicit approval packet acceptance.

### Blockers/Concerns

- CPU-heavy STT/LLM tasks must stay serialized.
- Public proxy/domain exposure still requires explicit approval.
- Secrets remain local `.env`; production secret process is documented and validated, but real public exposure secrets must be reviewed before launch.
- Channels layer defaults to in-memory for local compatibility but can switch to Redis with `CHANNEL_LAYER_BACKEND=redis`; durable outbox dispatcher is still v1.2 work.
- Phase 13 VPS smoke did not run live Ollama/SearXNG services because they are not deployed in the private stack; adapters degraded safely on DNS failures. v1.2 must decide deploy vs honest stub before beta demos.
- Local backend pytest outside Compose can fail with `psycopg.OperationalError: failed to resolve host 'db'`; run DB-backed tests in Compose/VPS environment or start local DB before treating as app regression.

## Session Continuity

Last session: 2026-05-16  
Stopped at: v1.2 complete. Public exposure decision: NOT EXECUTED because explicit approval was not granted.  
Resume file: `docs/operations/public-exposure-approval-packet.md`
