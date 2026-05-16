# Demo readiness

**Status:** Phase 19 CPU-only beta demo checklist. Public exposure remains approval-gated.

## Chosen provider mode

Default beta demo mode is **honest-degraded**:

- `faster-whisper`: CPU INT8 STT path may be demoed for 5-10 second chunks under light load.
- Ollama: disabled/not started by default; AI generation unavailable or degraded unless separately approved and validated.
- SearXNG: disabled/not started by default; research unavailable or degraded unless separately approved and validated.
- Public exposure: DNS, proxy, firewall, TLS, and public Compose bindings remain approval-gated.

Expected latency promise: async near-realtime transcript chunks, not sub-second voice-agent streaming. Do not promise GPU or paid-API latency.

## Related beta docs

- `docs/user/beta-user-guide.md` - user-facing dashboard, memory search, artifacts, commands, degraded states, and CPU-only limits.
- `docs/operations/beta-user-support.md` - operator triage, safe troubleshooting commands, evidence, escalation, and no-go criteria.

## Pre-demo checks

Run from repo root or approved local/private Compose host only. Do not run VPS commands unless user separately approves that host/action.

| Check | Command/evidence | Go condition |
| --- | --- | --- |
| Static docs | `grep -q "CPU-only" docs/operations/provider-operating-limits.md` | Provider limits exist and name CPU-only constraints |
| Release gate | `python scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml` | No `FAIL` rows; provider state understood |
| API status | Save `/api/status/` readiness JSON | Required demo paths `ok`, or degraded paths explicitly scripted |
| Provider benchmark smoke | `python scripts/provider-benchmark.py --skip-heavy --all` | Smoke completes; skipped/degraded states recorded honestly |
| Provider failure recovery | `cd apps/api && uv run --extra dev pytest core/tests/test_provider_failure_recovery.py` in environment with DB | Tests pass, or local DB blocker recorded and rerun in approved environment |
| Evidence bundle | Save command output, commit, status JSON, benchmark JSON, known risks | Operator can explain every degraded/unknown state |

## Go/no-go table

| Demo path | Go | Degraded allowed | no-go |
| --- | --- | --- | --- |
| Meeting capture + status | API/web reachable on approved private host; `/api/status/` core readiness acceptable | Non-demo provider states unknown/degraded and disclosed | DB/Redis/worker down, status unavailable, public exposure changed without approval |
| STT transcript chunks | Raw audio stored; `stt` worker available; no growing dead letters | Delayed chunks under CPU load, if explained as async | `faster-whisper` down for STT demo, STT circuit open, dead-letter growth |
| Ollama AI summary/action | Only if separately approved, running privately, benchmarked safe, provider `ok` | Disabled with explicit message: AI output unavailable in honest-degraded beta | Unapproved Ollama startup, large model, parallel generation, provider down while demo claims AI live |
| SearXNG research | Only if separately approved, running privately, benchmarked safe, provider `ok` | Disabled with explicit message: research unavailable in honest-degraded beta | Unapproved SearXNG startup/public exposure, repeated timeouts, fake/unstated fallback results |
| Public beta access | Separate public exposure approval packet accepted | None | Any DNS/proxy/firewall/TLS/public binding mutation without approval |

## Acceptable degraded states

Acceptable only when scripted before demo and visible to operator/user:

- Ollama unavailable in honest-degraded mode.
- SearXNG unavailable in honest-degraded mode.
- STT slower than realtime but processing 5-10 second chunks asynchronously.
- Provider readiness `unknown` for intentionally disabled local/free provider, with documented risk acceptance.
- Benchmark `skipped` for heavy checks in local smoke, if live provider proof is not claimed.

## no-go states

Stop or switch demo script when any applies:

- Required provider is `down`, `degraded`, or circuit-open for the selected demo path.
- `JobRun` has new provider dead letters.
- Queue backlog grows during pre-demo smoke.
- Operator cannot explain disabled/degraded provider behavior.
- Any public exposure change is needed but approval packet is missing.
- Demo script implies GPU/paid-API latency or sub-second streaming.

## Commands

Static docs checks:

```bash
test -f docs/operations/provider-operating-limits.md
grep -q "CPU-only" docs/operations/provider-operating-limits.md
grep -q "faster-whisper" docs/operations/provider-operating-limits.md
grep -q "no-go" docs/operations/demo-readiness.md
grep -q "approval-gated" docs/operations/demo-readiness.md
```

Safe benchmark smoke:

```bash
python scripts/provider-benchmark.py --skip-heavy --all --json-out evidence/provider-benchmark-smoke.json
```

Release gate on approved local/private Compose host:

```bash
python scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml
```

Provider failure/recovery tests in environment with configured PostgreSQL:

```bash
cd apps/api
uv run --extra dev pytest core/tests/test_provider_failure_recovery.py
```

## Evidence list

Save before demo decision:

- Git commit hash.
- Exact command output for docs checks and release gate.
- `/api/status/` readiness JSON.
- Provider benchmark JSON path and summary.
- Provider mode (`honest-degraded`, `hybrid`, or `live-lite`).
- Known disabled/degraded features and operator script.
- Any accepted risk owner/date.
- Public exposure approval record, if public access is part of demo.

## Rollback/degraded messaging

Use plain user-facing language:

- "Transcript processing runs on CPU in short queued chunks; it may lag under load."
- "AI summaries are disabled for this beta demo until local CPU limits are validated."
- "Web research is disabled for this beta demo until SearXNG is validated privately."
- "Provider status is degraded; meeting data remains stored, but AI/search output may be delayed or unavailable."

Rollback to honest-degraded provider mode:

```dotenv
BETA_PROVIDER_MODE=honest-degraded
OLLAMA_ENABLED=0
SEARXNG_ENABLED=0
```

Stopping/removing services, DNS/proxy/firewall/TLS changes, or public binding changes still require explicit approval.
