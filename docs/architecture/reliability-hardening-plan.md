# Reliability & Robustness Hardening Plan

**Project:** Real-Time AI Meeting Assistant & Workflow Automation Platform  
**Source PRD:** `docs/product/PRD.md`  
**Date:** May 2026  
**Version:** 0.1  
**Constraint:** CPU-only VPS, free/local-first AI stack  
**Current VPS Budget:** 2 vCPU, 7.9GB RAM, 96GB disk, 4GB swap  

---

## 1. Executive Decision

Reliability comes before AI cleverness.

MVP must behave like serious SaaS even when local models are slow, STT lags, search fails, or browser reconnects. Core rule:

```text
Never lose meeting data. Never block live meeting UI on slow AI. Every async job must be retryable, resumable, and inspectable.
```

---

## 2. Reliability Architecture Principles

1. **Append-only source of truth**
   - Transcript, commands, workflow events, agent events, and artifact status changes are append-only event records.
   - Derived summaries/artifacts can be rebuilt.

2. **Idempotent writes**
   - Client sends `Idempotency-Key` header for commands, audio chunks, transcript chunks, artifact creation, and meeting-scoped async job requests (`generate`, `research`, `agentic-workflows`).
   - Backend scopes keys by authenticated user, active workspace, method, path, and canonical payload hash.
   - Required write paths reject missing keys, replay successful duplicate responses, reject incompatible payload reuse with `409`, and avoid duplicate domain rows, jobs, outbox events, and worker enqueues.

3. **Outbox pattern for realtime events**
   - DB commit writes domain object + outbox event in same transaction.
   - Worker broadcasts outbox event to WebSocket.
   - If WebSocket broadcast fails, event remains replayable.

4. **Async-first AI**
   - STT, research, artifact generation, long summaries, and slide generation run in Celery.
   - UI shows queued/processing/ready/failed states.

5. **Circuit breakers**
   - SearXNG, Ollama, STT, embeddings, and artifact generators get timeout + retry + fallback.
   - After repeated failures, mark provider degraded and stop hammering service.

6. **Backpressure**
   - Limit concurrent STT/LLM/research tasks on CPU VPS.
   - Queue overload returns honest status, not timeout.

7. **Resync over perfect live delivery**
   - WebSocket is notification layer, not source of truth.
   - Frontend reconnect fetches latest state from REST snapshot.

---

## 3. Required Reliability Models

Add or confirm these models:

- `OutboxEvent`
- `IdempotencyKey`
- `JobRun`
- `ProviderHealth`
- `SystemEvent`
- `UsageEvent`
- `ErrorReport`
- `AudioChunk`

### OutboxEvent

Fields:

- `id`
- `workspace_id`
- `meeting_session_id`
- `event_type`
- `payload`
- `status`: `pending`, `sent`, `failed`
- `attempt_count`
- `last_error`
- `created_at`
- `sent_at`

### JobRun

Fields:

- `id`
- `job_type`
- `status`: `queued`, `processing`, `succeeded`, `failed`, `cancelled`, `dead_lettered`
- `idempotency_key`
- `input_hash`
- `attempt_count`
- `max_attempts`
- `started_at`
- `finished_at`
- `last_error`
- `result_ref`

### ProviderHealth

Fields:

- `provider_type`: `stt`, `llm`, `search`, `embedding`, `artifact`
- `provider_name`
- `status`: `healthy`, `degraded`, `down`
- `failure_count`
- `last_success_at`
- `last_failure_at`
- `cooldown_until`

---

## 4. VPS Resource Budget

Current Hostinger VPS capacity after cleanup:

| Resource | Current State | MVP Budget Rule |
|---|---:|---|
| CPU | 2 vCPU, load ~0.10 | Keep AI concurrency low; one STT or one LLM-heavy task at a time |
| RAM | 7.9GB total, ~6.0GB available | Reserve 1.5GB for OS/agents; new app stack max ~4.5GB |
| Swap | 4GB total, ~375MB used | Emergency buffer only; do not design for swap-heavy inference |
| Disk | 96GB total, 35GB used, 62GB free | Keep disk below 70GB used; rotate logs and audio chunks |
| Docker | 6 running containers | Keep meeting app isolated in its own Compose project |

Recommended MVP container limits:

| Service | Memory Target | Notes |
|---|---:|---|
| PostgreSQL + pgvector | 1.0–1.5GB | Primary data + vector store |
| Redis | 128–256MB | Channels + Celery broker |
| Django API | 512MB | ASGI + DRF |
| Celery default/outbox | 512MB | Small jobs |
| Celery STT/LLM worker | 1.5–2.0GB | Single concurrency only |
| Web/static server | 128–256MB | Caddy/Traefik/nginx |
| Ollama small model | 2–3GB active | Do not keep large models loaded |
| SearXNG | 256–512MB | Optional; can defer |

Capacity rule:

```text
Run one CPU-heavy AI task at a time. Prefer queued/degraded UI over memory pressure.
```

---

## 5. Queue Design

Use separate Celery queues so one slow path does not block everything.

```text
celery:default          small app tasks
celery:stt              faster-whisper chunk transcription
celery:llm              local Ollama calls
celery:research         SearXNG + fetch/summarize
celery:artifacts        Mermaid/chart/PPTX generation
celery:outbox           WebSocket event dispatch
celery:maintenance      cleanup, compaction, health checks
```

CPU-only worker concurrency:

```text
stt: 1
llm: 1
research: 2
artifacts: 1
outbox: 2
maintenance: 1
```

---

## 6. Retry Policy

Default retry policy:

| Job Type | Max Attempts | Backoff | Dead Letter? |
|---|---:|---|---|
| Outbox broadcast | 10 | exponential + jitter | yes |
| STT chunk | 3 | 10s, 30s, 90s | yes |
| LLM classification | 2 | 5s, 20s | yes |
| Research | 3 | 30s, 2m, 5m | yes |
| Embeddings | 3 | 10s, 30s, 90s | yes |
| Mermaid generation | 2 | 10s, 30s | yes |
| PPTX generation | 3 | 30s, 2m, 5m | yes |
| File parsing | 2 | 10s, 30s | yes |

Never retry validation errors, permission errors, or unsupported file types.

---

## 7. Meeting Data Safety

### Transcript safety

- Store raw `AudioChunk` before transcription.
- Store `TranscriptSegment` after successful STT.
- Keep `source`: `manual`, `audio_chunk`, `imported`.
- Keep `confidence` nullable.
- Keep `revision` integer for corrected transcripts.

### Summary safety

- Maintain rolling summaries every N transcript segments.
- Store summary checkpoints, not only latest summary.
- End-of-meeting summary builds from transcript + checkpoints + decisions + artifacts.

### Artifact safety

- Artifact creation must be two-phase:
  1. Create DB record as `queued`.
  2. Worker generates content/file and moves status to `ready`.
- Failed artifacts keep error + retry action.

---

## 8. WebSocket Robustness

WebSocket server sends events only. Database remains source of truth.

Client reconnect flow:

1. Connect WebSocket.
2. Request REST snapshot: meeting, transcript cursor, artifacts, activity, summary.
3. Send last seen event ID.
4. Server replays missing `OutboxEvent` records if available.
5. Client applies events idempotently by event ID.

Required event envelope:

```json
{
  "event_id": "uuid",
  "event_type": "artifact.updated",
  "meeting_session_id": "uuid",
  "sequence": 123,
  "created_at": "2026-05-16T12:00:00Z",
  "payload": {}
}
```

---

## 9. Provider Fallbacks

### STT

Primary:

```text
faster-whisper base.en int8
```

Fallback:

```text
faster-whisper tiny.en int8
```

Manual fallback:

```text
typed transcript chunk input
```

### LLM

Primary:

```text
qwen2.5:3b or qwen3:1.7b through Ollama
```

Fallback:

```text
rule-based command detection + deferred AI enrichment
```

### Research

Primary:

```text
SearXNG JSON search
```

Fallback:

```text
create research task as failed/deferred with retry button
```

---

## 10. Security Hardening

Required MVP controls:

- Workspace-scoped authorization on every object.
- Upload size limit.
- MIME sniffing + extension allowlist.
- Store uploads outside web root.
- Virus scan hook placeholder, even if disabled locally.
- Rate limits for commands, uploads, STT chunks, research requests.
- Secrets only in environment variables.
- Redact secrets and uploaded content previews from logs.
- Never expose raw file paths to frontend.

---

## 11. Observability Baseline

Minimum logs/metrics:

- Request ID
- User ID
- Workspace ID
- Meeting session ID
- Job ID
- Workflow run ID
- Agent run ID
- Provider name
- Duration ms
- Attempt count
- Token estimate where available
- Error type and redacted error message

Dashboards/checks:

- Queue depth per Celery queue
- Worker heartbeat
- Redis availability
- Postgres availability
- SearXNG health
- Ollama health
- STT average chunk latency
- WebSocket connected clients
- Failed jobs count
- Dead-letter count

---

## 12. Database Robustness

Required:

- UUID primary keys.
- `created_at`, `updated_at` on mutable models.
- `status` indexes on job/artifact/workflow tables.
- Foreign keys with explicit `on_delete` behavior.
- Partial indexes for pending jobs and outbox events.
- DB transactions around status transitions.
- Optimistic locking or guarded updates for jobs.
- Daily backup plan before production users.

Recommended indexes:

```sql
CREATE INDEX idx_transcript_meeting_time ON transcript_segment (meeting_session_id, start_ms);
CREATE INDEX idx_outbox_pending ON outbox_event (status, created_at) WHERE status = 'pending';
CREATE INDEX idx_jobrun_status_queue ON job_run (status, job_type, created_at);
CREATE INDEX idx_artifact_meeting_status ON generated_artifact (meeting_session_id, status);
```

---

## 13. Frontend Robustness

- Treat WebSocket events as incremental patches.
- Periodically reconcile with REST snapshot.
- Show degraded states explicitly.
- Keep command input usable if AI queues are busy.
- Retry failed artifacts/research from UI.
- Show queue position/status for long work.
- Never freeze transcript panel because artifact job is slow.

---

## 14. Release Gates

No production release unless:

- All core flows have idempotency keys.
- Celery retries and dead-letter states work.
- WebSocket reconnect resync works.
- Upload validation works.
- Artifact failures surface in UI.
- Meeting can end cleanly if AI workers are down.
- End summary can regenerate from stored transcript.
- Backup/restore tested on staging data.

---

## 15. Final Robust MVP Rule

```text
Data first. Events second. AI third. UI always honest.
```
