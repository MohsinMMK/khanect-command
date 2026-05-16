# Phase 13 Plan: Real CPU Provider Integrations

## Goal

Replace provider placeholders with bounded CPU-safe provider jobs while preserving the Phase 12 dashboard and release gate.

## Plan Status

- [x] 13-01: Provider/job reliability foundation.
- [x] 13-02: faster-whisper audio chunk transcription.
- [x] 13-03: Ollama bounded generation adapter.
- [x] 13-04: SearXNG source-aware search adapter.
- [ ] 13-05: Provider timeout/circuit/retry coverage.
- [ ] 13-06: VPS resource smoke for provider jobs.

## 13-01 Completed Scope

- Added shared provider circuit helpers:
  - `record_provider_failure`
  - `record_provider_success`
  - `assert_provider_available`
- Added shared job lifecycle helpers:
  - `start_job`
  - `succeed_job`
  - `fail_job`
- Routed existing artifact jobs to the `artifacts` Celery queue.
- Routed health probes to the `maintenance` Celery queue.
- Updated local/prod workers to consume:
  - `default`
  - `stt`
  - `llm`
  - `research`
  - `artifacts`
  - `outbox`
  - `maintenance`
- Added optional Redis channel-layer configuration through `CHANNEL_LAYER_BACKEND=redis`.
- Added `channels-redis` dependency to the API image.

## 13-02 Completed Scope

- Added `AudioChunkSerializer` and `/api/audio-chunks/` upload endpoint.
- Validated workspace ownership, active meeting state, and configured max upload size before storing files.
- Stored raw audio files under `MEDIA_ROOT/audio_chunks/{workspace}/{meeting}/...` before any STT attempt.
- Added `request_audio_transcription` to create `JobRun` records and queue `core.transcribe_audio_chunk` on the `stt` queue.
- Implemented `FasterWhisperProvider` using CPU-safe environment settings:
  - `STT_MODEL` / `FASTER_WHISPER_MODEL`
  - `FASTER_WHISPER_DEVICE`
  - `FASTER_WHISPER_COMPUTE_TYPE`
  - `FASTER_WHISPER_BEAM_SIZE`
  - `FASTER_WHISPER_LANGUAGE`
- Added `transcribe_audio_chunk` Celery task with provider circuit checks, shared job lifecycle updates, transcript segment creation, audio chunk status updates, and failed-job event emission.
- Added `faster-whisper` and `ctranslate2` dependencies to the API image.
- Added tests for queued upload, cross-workspace denial, ended-meeting rejection, successful STT, and provider failure/dead-letter behavior.

## 13-03 Completed Scope

- Added isolated `OllamaGenerationClient` in `apps/api/core/llm.py`.
- Uses bounded non-streaming `/api/generate` calls with:
  - base URL
  - model
  - timeout
  - max token / `num_predict` limit
  - provider options
- Returns degraded result objects for blank prompts, HTTP errors, network failures, invalid JSON, provider errors, and empty responses.
- Added `OllamaProvider` wrapper behind the shared provider interface.
- Added meeting-scoped `POST /api/meetings/{id}/generate/` action.
- Added `request_llm_generation` service helper and `core.generate_with_ollama` Celery task on the `llm` queue.
- Wrapped generation jobs with `ProviderHealth`, `JobRun`, and outbox lifecycle events.
- Added adapter and task/API tests.

## 13-04 Completed Scope

- Added isolated `SearxngSearchProvider` in `apps/api/core/search.py`.
- Normalizes source-aware results with title, URL, snippet/content, sources, category, score, published date, and raw payload.
- Returns degraded result objects for blank queries, HTTP errors, network failures, invalid JSON, and missing base URL.
- Added `SearxngProvider` wrapper behind the shared provider interface.
- Added meeting-scoped `POST /api/meetings/{id}/research/` action.
- Added `request_research_search` service helper and `core.run_searxng_search` Celery task on the `research` queue.
- Wrapped research jobs with `ProviderHealth`, `JobRun`, and outbox lifecycle events.
- Added adapter and task/API tests.

## Next: 13-05 Provider Hardening

Recommended task sequence:

1. Add explicit tests for open-circuit behavior in STT, Ollama, and SearXNG tasks.
2. Add timeout-path coverage for the adapter wrappers, not just isolated clients.
3. Verify failed provider jobs transition to `failed` then `dead_letter` at max attempts.
4. Add regression coverage that queued meeting provider jobs appear in meeting snapshots.
5. Confirm all provider tasks keep failure events source-specific: `stt.failed`, `llm.failed`, `research.failed`.
6. Keep real model/network execution deferred to `13-06` resource smoke.
