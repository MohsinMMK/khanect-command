# Provider benchmark evidence template

## Run metadata

- Date/time (UTC):
- Git commit:
- Branch:
- Hostname / host class:
- CPU / RAM:
- Disk free / used:
- Mode: `skip-heavy` / `active-checks`
- Operator:
- Approval reference, if live VPS/provider startup involved:

## Provider config

- STT model:
- faster-whisper device:
- faster-whisper compute type:
- faster-whisper beam size:
- Ollama base URL (no secrets):
- Ollama model:
- Ollama num_predict:
- SearXNG base URL (no secrets):
- SearXNG max results / language:

## Command

```bash
# paste exact command here
```

- JSON output path:

## JSON status summary

| Provider | Status | Success | wall_time_seconds / wall_time | Notes |
| --- | --- | --- | --- | --- |
| faster-whisper |  |  |  |  |
| ollama |  |  |  |  |
| searxng |  |  |  |  |

## Resource observations

- Script `resource_hint.max_rss_mb`:
- Host memory before / after:
- Host disk before / after:
- CPU/load observation:
- Any timeout, retry, or circuit-breaker signal:

## Degraded/failure evidence

- Provider:
- Exact error text:
- Expected? yes/no
- User-facing/operator-facing status remains honest? yes/no
- `ProviderHealth` / `JobRun` evidence if app task path was exercised:

## Final decision

- Decision: `honest-degraded` / `hybrid` / `live-lite` / `no-go`
- Rationale:
- Required follow-up:
- Public exposure unchanged? yes/no
- Secrets included in evidence? no
