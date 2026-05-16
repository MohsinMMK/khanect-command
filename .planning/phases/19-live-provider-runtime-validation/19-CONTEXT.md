# Phase 19: Live Provider Runtime Validation - Context

**Gathered:** 2026-05-16  
**Status:** Ready for planning  
**Source:** Roadmap + provider implementation + Phase 18 ops outputs

<domain>
## Phase Boundary

Phase 19 validates AI/search provider runtime behavior for the CPU-only Hostinger VPS beta path. It decides whether Ollama/SearXNG are live for beta or honestly stubbed/degraded, measures provider resource limits, tests failure/recovery behavior, and documents demo readiness.

This phase may prepare commands and approval packets, but must not mutate public exposure. Do not change DNS, proxy, firewall, TLS, or public Compose bindings. Do not install/start/stop VPS services without explicit approval.

## Requirements

- **PRODPROV-01**: Ollama/SearXNG beta runtime mode is either deployed and validated or explicitly stubbed with honest degraded UI.
- **PRODPROV-02**: faster-whisper/Ollama/SearXNG CPU/RAM/runtime limits are measured or explicitly bounded before beta demos.
- **PRODPROV-03**: Provider failure and recovery paths update `ProviderHealth`, `JobRun`, and UI status honestly.
- **PRODPROV-04**: Provider operating limits and demo readiness are documented for operators.

## Phase Success Criteria

1. Ollama and SearXNG are deployed for beta or explicitly stubbed with degraded UI.
2. STT/LLM/search resource usage is measured under representative load.
3. Provider failure and recovery paths update `ProviderHealth`, `JobRun`, and UI status.
4. Operator docs state demo mode, limits, expected latency, fallback behavior, and no-GPU constraints.
</domain>

<decisions>
## Current Provider State

- STT: `faster-whisper` CPU INT8, default `tiny.en`, async queue `stt`, raw `AudioChunk` stored before transcription.
- LLM: Ollama client in `apps/api/core/llm.py`/`providers.py`, default `qwen3:1.7b`, async queue `llm`.
- Search: SearXNG client in `apps/api/core/search.py`/`providers.py`, default internal URL `http://searxng:8080`, async queue `research`.
- Provider health: `ProviderHealth` model and circuit helpers record failures/recovery.
- Job state: `JobRun` lifecycle records queued/running/succeeded/failed/dead-letter states.
- Status: `/api/status/` includes providers/jobs/readiness/outbox signals.

## VPS Constraints

- Hostinger KVM 2: 2 vCPU / ~8GB RAM / no GPU.
- Heavy AI must stay async and CPU-safe.
- Avoid always-on large LLM.
- Keep memory budget conservative; reserve ~1.5GB RAM and max new stack about ~4.5GB RAM.
- STT target is 5-10 second chunks, not realtime voice-agent streaming.

## Runtime Mode Decision

Phase 19 should produce a clear beta mode:

1. **Live-lite**: faster-whisper live; SearXNG live if light; Ollama live with smallest model only if measured safe.
2. **Honest degraded**: faster-whisper live; Ollama/SearXNG disabled/stubbed with explicit UI/provider status.
3. **Hybrid**: SearXNG live, Ollama degraded; or Ollama live-on-demand only.

Any VPS deployment or service mutation requires explicit approval before execution.
</decisions>

<references>
## Canonical References

- `.planning/PROJECT.md`
- `.planning/ROADMAP.md`
- `.planning/REQUIREMENTS.md`
- `.planning/STATE.md`
- `.planning/codebase/ARCHITECTURE.md`
- `.planning/codebase/INTEGRATIONS.md`
- `.planning/codebase/CONCERNS.md`
- `docs/operations/beta-operations-readiness.md`
- `docs/operations/beta-release-gate.md`

## Key Source Files

- `apps/api/core/providers.py`
- `apps/api/core/llm.py`
- `apps/api/core/search.py`
- `apps/api/core/tasks.py`
- `apps/api/core/status.py`
- `apps/api/core/provider_health.py`
- `apps/api/core/jobs.py`
- `apps/api/core/models.py`
- `apps/api/config/settings.py`
- `apps/web/src/meetingReducer.ts`
- `apps/web/src/components/MeetingDashboard.tsx`
- `infra/docker/compose.prod.yml`
- `.env.example`
</references>
