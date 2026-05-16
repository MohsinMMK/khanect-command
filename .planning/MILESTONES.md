# Milestones

## v1.2 Production Beta Readiness — Planned

**Started:** 2026-05-16  
**Status:** Planning  
**Tag:** Pending

### Delivered

- Stabilization and test confidence.
- Production operations readiness.
- Live provider runtime validation.
- Product beta UX.
- Public exposure approval path.

### Planned

- v1.3 scope pending.
- Live provider runtime validation.
- Product beta UX.
- Public exposure approval path.

### Safety Notes

- Public exposure execution remains approval-gated.
- No DNS/proxy/firewall/TLS/Compose public binding changes without explicit approval packet acceptance.

## v1.1 Product Hardening — Complete

**Completed:** 2026-05-16
**Status:** Passed private VPS release gates
**Tag:** `v1.1`

### Delivered

- Product-grade auth/session/workspace UX.
- Browser meeting dashboard with transcript, activity, jobs, artifacts, and reconnect snapshot flow.
- CPU-safe provider integrations:
  - faster-whisper INT8 CPU STT
  - bounded Ollama generation
  - source-aware SearXNG search
- Durable meeting intelligence:
  - decisions
  - action items
  - summaries
  - command jobs
- Structured JSON request/job/provider/task logs with safe redaction.
- `/api/health/` liveness and `/api/status/` readiness.
- VPS database backup script, checksum/metadata/catalog verification, and restore drill in release gate.
- Public exposure readiness docs:
  - reverse proxy/domain/TLS plan
  - production security checklist and env validator
  - public exposure approval packet

### Archived Artifacts

- `docs/history/v1.1/phase11/`
- `docs/history/v1.1/phase12/`
- `docs/history/v1.1/phase13/`
- `docs/history/v1.1/phase14/`
- `docs/history/v1.1/phase15/`
- `docs/history/v1.1/phase16/`

### Remaining for v1.2+

- Public exposure execution only after explicit approval packet acceptance.
- Static production frontend serving decision.
- Rate-limit/auth abuse implementation beyond checklist policy.
- Media/audio backup plan before real user uploads.
- Live Ollama/SearXNG deployment and resource testing if user-facing AI demos require them.
- Durable multi-process outbox dispatcher.

## v1.0 MVP Foundation — Complete

**Completed:** 2026-05-16  
**Status:** Passed release gate  
**Tag:** `v1.0`

### Delivered

- GSD planning system initialized and committed.
- Private GitHub repo created: `MohsinMMK/khanect-command`.
- Monorepo scaffold created for API, web, Docker infra, docs, and scripts.
- Django 5.2/Python 3.12 backend scaffold with DRF, Channels, Celery, PostgreSQL+pgvector, Redis.
- Core domain models and API route skeletons:
  - Workspace
  - Meeting
  - TranscriptSegment
  - UploadedContext / ContextChunk
  - AudioChunk
  - GeneratedArtifact
- Reliability primitives:
  - IdempotencyKey
  - OutboxEvent
  - JobRun
  - ProviderHealth
- CPU-safe provider placeholders:
  - faster-whisper
  - Ollama
  - SearXNG
- Artifact workflows:
  - Mermaid
  - chart JSON
  - PPTX outline
- Vite/React frontend foundation.
- Local and production Docker Compose files with resource limits.
- Private Hostinger VPS deploy under `/opt/khanect/infra/meeting-ai`.
- VPS smoke workflow passed.
- Release-gate smoke passed locally and on VPS:
  - WebSocket reconnect
  - Idempotency mismatch
  - Failed-job/dead-letter
  - Backup/restore temporary DB drill

### Archived Artifacts

- `.planning/milestones/v1.0/v1.0-ROADMAP.md`
- `.planning/milestones/v1.0/v1.0-REQUIREMENTS.md`
- `.planning/milestones/v1.0/v1.0-MILESTONE-AUDIT.md`

### Remaining after v1.0

Handled in v1.1: product auth UX, real provider integrations, meeting workspace UI, observability, recurring backups, and public exposure readiness docs. Public proxy/domain execution still requires explicit approval.
