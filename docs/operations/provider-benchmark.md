# Provider benchmark runbook

**Status:** Phase 19-02 tooling. Safe by default. No provider startup.

## Purpose

Measure or bound CPU-only provider behavior for `faster-whisper`, Ollama, and SearXNG before beta demo decisions. Script runs checks serially and emits JSON evidence.

## Guardrails

- CPU-only/no-GPU target: Hostinger KVM 2, 2 vCPU / 8 GB RAM.
- Defaults are serial. Do not parallelize STT, LLM, and search checks.
- Script does not start providers, mutate Compose, run VPS commands, change DNS/proxy/firewall/TLS, or expose ports.
- Heavy work is opt-in or timeout-bounded. Use `--skip-heavy` for local smoke.
- Live VPS provider startup or Compose mutation requires explicit approval before running any startup command.
- Keep Ollama model small (`qwen3:1.7b`) unless later validation approves otherwise.

## Local/private commands

Help and compile:

```bash
python -m py_compile scripts/provider-benchmark.py
python scripts/provider-benchmark.py --help
```

Safe smoke; no model load/generation/live metasearch:

```bash
python scripts/provider-benchmark.py --skip-heavy --all
```

Write JSON evidence:

```bash
python scripts/provider-benchmark.py --skip-heavy --all --json-out evidence/provider-benchmark-smoke.json
```

Active STT check with generated silent WAV, bounded timeout:

```bash
python scripts/provider-benchmark.py --stt --timeout 120 --json-out evidence/provider-benchmark-stt.json
```

Active Ollama generation check, only when Ollama is already running on approved private host:

```bash
OLLAMA_BASE_URL=http://localhost:11434 OLLAMA_MODEL=qwen3:1.7b \
  python scripts/provider-benchmark.py --ollama --timeout 60 --json-out evidence/provider-benchmark-ollama.json
```

Active SearXNG search check, only when SearXNG is already running on approved private host:

```bash
SEARXNG_BASE_URL=http://localhost:8080 \
  python scripts/provider-benchmark.py --searxng --timeout 30 --json-out evidence/provider-benchmark-searxng.json
```

Serial all-active benchmark, only after providers already exist and approval covers target host/mode:

```bash
python scripts/provider-benchmark.py --all --timeout 120 --json-out evidence/provider-benchmark-all.json
```

## Expected degraded results

When providers are absent:

- `--skip-heavy --all` should pass as script smoke. STT and SearXNG may be `skipped`; Ollama probe may be `degraded` if `OLLAMA_BASE_URL` is unavailable.
- Active Ollama should return `status: degraded` on connection failure or non-200 response.
- Active SearXNG should return `status: degraded` on connection failure or non-200 response.
- Active STT may return `status: degraded` if `faster-whisper` is missing, model download is unavailable, or timeout expires.

Degraded provider status is evidence, not script crash. Save JSON and record exact error text.

## Evidence to capture

Use `docs/operations/provider-benchmark-evidence-template.md` and attach:

- Date, commit, host, mode.
- Exact command and JSON output path.
- Provider versions/models and base URLs without secrets.
- `wall_time_seconds` / `wall_time` per check.
- Memory/disk observations from approved local/private host.
- Pass/fail/degraded/skipped statuses.
- Final decision: honest-degraded, hybrid, live-lite, or no-go.

## Approval gate

Do not start or install Ollama/SearXNG on live VPS without explicit approval. Approval packet must include target mode, exact commands or Compose diff, resource limits, rollback, and statement that no public exposure changes occur.
