# Provider runtime mode

**Status:** Phase 19-01 decision. No VPS/provider service mutation executed.

## Decision

Beta starts in **honest-degraded** provider mode.

- `BETA_PROVIDER_MODE=honest-degraded`
- `OLLAMA_ENABLED=0`
- `SEARXNG_ENABLED=0`
- `faster-whisper` remains CPU-only local STT path (`tiny.en`, `cpu`, `int8`, beam size `1`).

Rationale: Hostinger target is CPU-only (2 vCPU / 8 GB RAM, no GPU). Current production Compose does not start Ollama or SearXNG. Provider clients already fail with degraded status when backing services are absent, and task failures update `ProviderHealth`/`JobRun` rather than pretending live AI/search is available.

## Modes

| Mode | STT | Ollama | SearXNG | When to use |
| --- | --- | --- | --- | --- |
| `honest-degraded` | Live CPU `faster-whisper` | Disabled/not started; degraded on call | Disabled/not started; degraded on call | Default beta safety mode before resource proof |
| `hybrid` | Live CPU `faster-whisper` | Disabled or operator-started on demand | Live only after approved service start | Search-first demo after SearXNG resource proof |
| `live-lite` | Live CPU `faster-whisper` | Small model only (`qwen3:1.7b`) after resource proof | Live after resource proof | Later beta demo after Phase 19 validation |

## Current behavior when services are absent

- Ollama base URL defaults to `http://ollama:11434`.
- SearXNG base URL defaults to `http://searxng:8080`.
- `infra/docker/compose.prod.yml` does not define `ollama` or `searxng` services.
- Ollama request failure returns provider status `degraded`; caller marks `ProviderHealth` failure and `JobRun` failed/dead-letter according to retries.
- SearXNG request failure returns provider status `degraded`; caller marks `ProviderHealth` failure and `JobRun` failed/dead-letter according to retries.
- UI/status must present degraded provider state honestly; do not market GPU-speed or paid-API latency.
- `/api/health/` stays lightweight database liveness. `/api/status/` carries sanitized provider readiness and can be `degraded` while HTTP remains 200 when core dependencies are up.

## Resource assumptions

- CPU-only host; no GPU acceleration.
- STT target: 5-10 second chunks, async queue, not sub-second voice-agent streaming.
- Avoid always-on large LLMs.
- Keep worker concurrency conservative (`--concurrency=1`, prefetch `1`).
- Keep Ollama model bounded to `qwen3:1.7b` unless later validation approves otherwise.

## Enable/disable guidance

Edit `.env` only after explicit approval and after resource validation plan exists.

Honest degraded default:

```dotenv
BETA_PROVIDER_MODE=honest-degraded
OLLAMA_ENABLED=0
SEARXNG_ENABLED=0
OLLAMA_BASE_URL=http://ollama:11434
SEARXNG_BASE_URL=http://searxng:8080
```

Hybrid candidate after approval:

```dotenv
BETA_PROVIDER_MODE=hybrid
OLLAMA_ENABLED=0
SEARXNG_ENABLED=1
SEARXNG_BASE_URL=http://searxng:8080
```

Live-lite candidate after approval and measurement:

```dotenv
BETA_PROVIDER_MODE=live-lite
OLLAMA_ENABLED=1
SEARXNG_ENABLED=1
OLLAMA_MODEL=qwen3:1.7b
OLLAMA_NUM_PREDICT=384
PROVIDER_TIMEOUT_SECONDS=30
PROVIDER_MAX_RETRIES=1
```

These flags document operator intent for beta mode. They do not start providers by themselves; Compose service additions/startup require separate approval.

## Approval gate

Do not run provider startup, Docker Compose mutation, DNS, proxy, firewall, TLS, or public binding changes without explicit user approval.

Approval packet must include:

1. Target mode (`hybrid` or `live-lite`).
2. Exact Compose diff or command list.
3. CPU/RAM/disk limits and rollback.
4. Expected degraded behavior if provider fails.
5. Confirmation that no public exposure changes occur.

## Rollback/degraded behavior

Rollback to honest degraded:

```dotenv
BETA_PROVIDER_MODE=honest-degraded
OLLAMA_ENABLED=0
SEARXNG_ENABLED=0
```

Then stop/remove provider services only if explicit approval covers that action. App should continue to accept meeting data, run STT if available, and mark LLM/search work degraded or failed honestly through `ProviderHealth`, `JobRun`, and `/api/status/` readiness.

## Public exposure

No public exposure changes are part of provider runtime validation. Keep API/web bindings private/local as currently configured unless Phase 21 approval packet is accepted.
