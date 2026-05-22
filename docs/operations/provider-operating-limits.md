# Provider operating limits

**Status:** Phase 19 CPU-only beta limits. Public exposure remains approval-gated.

## Operating mode

Default beta mode is **honest-degraded**:

- STT: `faster-whisper` CPU INT8 path may run for beta.
- LLM: Ollama is disabled/not started by default.
- Search: SearXNG is disabled/not started by default.
- Heavy provider work stays async through Celery queues, never inline request/response UI promises.

Target host is Hostinger KVM 2: 2 vCPU, 8 GB RAM, no GPU. Operators must not promise GPU latency, paid-API latency, or sub-second voice-agent streaming.

## Concrete provider limits

| Provider | Beta limit | Expected latency/behavior | No-go signals |
| --- | --- | --- | --- |
| `faster-whisper` | CPU only, `tiny.en` default, INT8, beam size `1`, 5-10 second chunks | Near-realtime transcript chunks after queued processing; not sub-second streaming | Model load fails, chunk backlog grows, worker RAM/CPU starves app, transcript jobs dead-letter |
| Ollama | Disabled by default. If approved later: smallest model only, `qwen3:1.7b`, short context/output, serial queue | Slow CPU generation; use for small summaries/actions only after proof | Always-on large model, parallel generations, RAM pressure, circuit open, user-facing claims of instant AI |
| SearXNG | Disabled by default. If approved later: light/private metasearch only, serial research queue, short timeout | Search may degrade, timeout, or return limited results | Public exposure without approval, provider down, repeated non-200/timeouts, unexpected external dependency limits |

## `faster-whisper` limits

Use these bounds until stronger evidence exists:

- Model: `tiny.en` default; `base.en` only after measured CPU/RAM proof.
- Device/compute: CPU INT8 only.
- Chunk size: 5-10 seconds. Smaller chunks increase queue overhead; larger chunks increase latency and retry cost.
- Queue: `stt`, serialized/conservative worker settings (`--concurrency=1`, prefetch `1`) on CPU-only beta.
- Input durability: store raw `AudioChunk` before STT so failed transcription can be retried or marked honestly.
- Degraded behavior: accepted meeting data remains stored; transcript chunk may be delayed, failed, or dead-lettered; UI/status must show degraded provider/job state.

Do not describe STT as live voice-agent streaming. Correct promise: async near-realtime chunks under light beta load.

## Ollama limits

Ollama is not part of default beta startup. If an approved private validation enables it:

- Model: `qwen3:1.7b` only unless benchmark evidence approves another small model.
- Output: cap response length; use short prompts and summaries.
- Context: keep meeting excerpts bounded; do not send full long meetings into CPU LLM synchronously.
- Queue: `llm`, serialized; no parallel generations on 2 vCPU beta host.
- Timeout/retry: bounded timeout and max retry; failed final attempts become `JobRun` failed/dead-letter.
- Resource budget: avoid always-on large LLM; preserve app/DB/Redis headroom and at least ~1.5 GB RAM reserve.

Expected behavior on absent/down Ollama: provider health becomes degraded/down, job fails or dead-letters after retries, UI/status tells user AI output is unavailable or delayed.

## SearXNG limits

SearXNG is not part of default beta startup. If an approved private validation enables it:

- Scope: light research only; no scrape-heavy or high-fanout workloads.
- Queue: `research`, serialized; avoid concurrent metasearch under beta CPU/network limits.
- Timeout: short bounded request timeout; save exact failure text in evidence.
- Results: small result count; do not guarantee complete web coverage.
- External limits: upstream engines may throttle, block, or return partial results.

Expected behavior on absent/down SearXNG: search/research is disabled or degraded; product must not hide failures behind fabricated results.

## Queue and resource budget

Use provider queues to protect the app:

- `default` for unmapped/small app tasks only.
- `stt` for faster-whisper transcription.
- `llm` for Ollama/OpenAI generation, summaries, command routing, and agentic workflows.
- `research` for SearXNG work.
- `artifacts` for chart/canvas/artifact generation.
- `outbox` for realtime event delivery.
- `maintenance` for health probes and cleanup/background work.

Dead-letter policy: STT jobs attempt 3 times, LLM-routed jobs attempt 2 times, research jobs attempt 3 times, artifacts attempt 2 times, and outbox events attempt 10 dispatches before `dead_letter`. Retry countdowns are bounded and recorded through `JobRun`/`OutboxEvent`; failed rows are retained for inspection/replay rather than deleted.

CPU-only beta guidance:

- Run heavy provider checks serially.
- Keep provider worker concurrency at `1` unless benchmark evidence says otherwise.
- Keep total new app stack around ~4.5 GB RAM and reserve ~1.5 GB RAM for OS/headroom.
- Keep disk usage below operational budget; raw audio and backups need retention controls.
- Treat queue backlog, dead letters, and circuit-open providers as beta no-go unless explicitly accepted as degraded demo mode.

## Honest degraded behavior

Allowed degraded behavior:

- STT delayed but raw audio stored.
- LLM/search unavailable with clear degraded status.
- `ProviderHealth` records failure/down/recovery.
- `JobRun` records queued/running/succeeded/failed/dead-letter state.
- `/api/status/` and UI status disclose provider readiness.

Not allowed:

- Claiming GPU/paid-API latency on CPU-only host.
- Claiming sub-second streaming transcription.
- Hiding provider failures behind fake AI/search output.
- Public DNS/proxy/firewall/TLS/Compose binding changes without explicit approval.

## Evidence required before mode upgrade

Before moving from `honest-degraded` to `hybrid` or `live-lite`, save:

- `docs/operations/provider-benchmark-evidence-template.md` filled with command, commit, host, mode, JSON output path, wall time, resource observations, and final decision.
- `/api/status/` readiness snapshot showing provider state.
- `ProviderHealth` and `JobRun` evidence for failure/recovery.
- Rollback/degraded messaging.
- Explicit approval packet confirming no public exposure change unless separately approved.
