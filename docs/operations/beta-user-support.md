# Beta user support guide

**Status:** CPU-only beta support guide. Public exposure remains approval-gated.

## Purpose

Use this guide when beta users report confusing latency, missing transcript text, failed commands, missing artifacts, or degraded provider messages. Keep support answers honest: data first, events second, AI third, UI always honest.

Read with:

- `docs/user/beta-user-guide.md`
- `docs/operations/provider-operating-limits.md`
- `docs/operations/demo-readiness.md`
- `docs/operations/beta-operations-readiness.md`

## Support stance

Default beta mode is honest-degraded:

- CPU-only host, no GPU.
- STT uses queued 5-10 second chunks when enabled.
- Ollama is disabled/not started by default.
- SearXNG is disabled/not started by default.
- Heavy provider work runs async through queues.
- Public DNS/proxy/firewall/TLS/public bindings remain approval-gated.

Never tell users output is instant, GPU-backed, paid-API fast, or sub-second voice-agent streaming.

## Evidence to collect first

Ask user for:

- Meeting title/id and approximate timestamp.
- Browser action before issue: start meeting, upload/capture, refresh, reconnect, command, artifact request.
- Screenshot of status panel, transcript area, command row, artifact row, or error.
- Exact command text.
- Artifact kind/title.
- Whether issue persists after refresh/resync.

Operator evidence to save:

- Git commit hash.
- `/api/status/` readiness snapshot from approved environment.
- Release gate output if demo/beta decision is affected.
- Relevant `ProviderHealth` and `JobRun` rows/counts.
- Queue backlog/dead-letter evidence.
- Exact error text.
- Whether public exposure approval exists if access path changed.

## Safe troubleshooting commands

Run only from repo root or approved local/private Compose host. Do not run VPS, DNS, proxy, firewall, TLS, service start/stop, destructive Docker, or public binding commands without explicit approval.

Docs checks:

```bash
grep -q "CPU-only" docs/operations/provider-operating-limits.md
grep -q "no-go" docs/operations/demo-readiness.md
grep -q "approval-gated" docs/operations/demo-readiness.md
grep -q "memory search" docs/user/beta-user-guide.md
grep -q "degraded" docs/operations/beta-user-support.md
```

Release gate on approved local/private Compose host:

```bash
python scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml
```

Provider benchmark smoke:

```bash
python scripts/provider-benchmark.py --skip-heavy --all --json-out evidence/provider-benchmark-smoke.json
```

Provider failure/recovery tests in environment with configured PostgreSQL:

```bash
cd apps/api
uv run --extra dev pytest core/tests/test_provider_failure_recovery.py
```

API status snapshot path used by release gate:

```bash
docker compose -f infra/docker/compose.prod.yml exec -T api \
  python manage.py shell -c "import json; from django.test import Client; c=Client(HTTP_HOST='localhost'); print(json.dumps(c.get('/api/status/').json(), indent=2))"
```

## Common user issues

### Transcript appears late

Likely cause: CPU STT queue processing 5-10 second chunks, worker busy, or backlog.

Tell user: "Transcript processing runs on CPU in short queued chunks; it may lag under load. Meeting audio should stay stored while processing catches up."

Check:

- `stt` worker available for selected demo path.
- New dead letters.
- Queue backlog growth.
- Provider health/circuit state.
- Raw audio stored before STT.

no-go if STT is required for demo and `faster-whisper` is down, circuit-open, or dead letters grow.

### AI summary/actions missing

Likely cause: Ollama disabled by default, degraded/down, or job failed.

Tell user: "AI summaries are disabled or delayed in this CPU-only beta until local limits are validated. Meeting data remains stored."

Check:

- Provider mode and approval record for Ollama.
- `llm` queue/job status.
- `ProviderHealth` for Ollama.
- Failed/dead-letter `JobRun` records.

no-go if demo claims live AI but Ollama is unapproved, disabled, down, circuit-open, or running unsafe large/parallel model.

### Research command fails

Likely cause: SearXNG disabled by default, degraded/down, timeout, or upstream throttling.

Tell user: "Web research is disabled or degraded in this beta unless SearXNG has been approved and validated privately. We will not fabricate search results."

Check:

- Provider mode and approval record for SearXNG.
- `research` queue/job status.
- Timeout/non-200 errors.
- Provider health/circuit state.

no-go if research is needed for demo and SearXNG is unapproved/down or repeated timeouts occur.

### Artifact preview missing

Likely cause: artifact job pending, failed, empty content, or binary download not exposed.

Tell user: "Artifacts generate asynchronously. Mermaid, chart JSON, and PPTX outline support preview/copy/download of generated text/JSON when ready. Binary PPTX download is not available yet."

Check:

- Artifact status and error message.
- `artifacts` queue/job status.
- Provider dependency for artifact type.
- Whether `content_json` exists.

no-go if artifact is required for demo and job failed/dead-lettered or operator cannot explain missing binary download.

### Memory search misses expected item

Likely cause: memory search scans current loaded dashboard snapshot only; backend data may need resync, or job has not produced result yet.

Tell user: "Meeting memory search scans loaded transcript, decisions, actions, summary, artifacts, and commands. Refresh/resync may be needed after queued jobs finish."

Check:

- Item exists in backend snapshot.
- Realtime reconnect/resync path.
- User searched exact visible terms.
- Relevant job still queued/running.

### Command stuck queued/running

Likely cause: worker unavailable, provider unavailable, CPU backlog, or serialized queue busy.

Tell user: "Commands run asynchronously on CPU queues. Status may remain queued/running while worker/provider finishes or fails honestly."

Check:

- Worker count and queues from `/api/status/` readiness.
- Queue backlog.
- Provider health.
- JobRun state and retry/dead-letter status.

no-go if required command path has no worker, provider down, or growing backlog.

## Escalation criteria

Escalate to engineering/owner when:

- New dead-letter jobs appear for required demo path.
- Queue backlog grows during smoke/demo.
- Provider health is down/degraded/circuit-open for required feature.
- `/api/status/` unavailable or core readiness down.
- User reports lost meeting data after accepted capture/upload.
- Public access path requires DNS/proxy/firewall/TLS/public binding change.
- Operator cannot explain degraded state honestly.

## no-go criteria

Stop beta/demo path or switch script when:

- Required provider is `down`, `degraded`, or circuit-open.
- `JobRun` has new provider dead letters.
- DB/Redis/worker/outbox readiness is down for selected path.
- STT demo needs transcript but `faster-whisper` unavailable.
- Demo claims AI/search live but Ollama/SearXNG lack approval/evidence.
- Any public exposure mutation is needed without approval packet.
- Script implies GPU/paid-API latency or sub-second streaming.

## Approved language

Use plain language:

- "This beta runs on CPU-only infrastructure. Some work is queued and can lag."
- "Meeting data remains stored, but AI/search output may be delayed or unavailable."
- "Ollama and SearXNG are disabled by default until approved and validated."
- "Public exposure remains approval-gated; we cannot change DNS/proxy/firewall/TLS without approval."

Avoid:

- "Instant AI."
- "Live voice-agent transcription."
- "GPU speed."
- "Search always complete."
- "Public access can be enabled now" without approval.
