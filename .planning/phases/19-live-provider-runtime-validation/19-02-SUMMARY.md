---
phase: 19-live-provider-runtime-validation
plan: 02
subsystem: operations
tags: [providers, benchmark, faster-whisper, ollama, searxng, cpu-only]
requires:
  - phase: 19-live-provider-runtime-validation
    plan: 01
    provides: honest-degraded provider runtime mode
provides:
  - safe provider benchmark script
  - provider benchmark operator runbook
  - provider benchmark evidence template
affects: [phase-19-provider-validation, beta-operations, provider-health]
tech-stack:
  added: []
  patterns: [serial benchmark checks, skip-heavy smoke, approval-gated live provider validation]
key-files:
  created:
    - scripts/provider-benchmark.py
    - docs/operations/provider-benchmark.md
    - docs/operations/provider-benchmark-evidence-template.md
    - .planning/phases/19-live-provider-runtime-validation/19-02-SUMMARY.md
  modified: []
key-decisions:
  - "Benchmark tooling does not start providers, mutate VPS, or run public exposure commands."
  - "Safe smoke uses --skip-heavy --all and records skipped/degraded evidence instead of requiring live providers."
  - "Live VPS Ollama/SearXNG benchmark remains pending explicit approval and provider startup plan."
patterns-established:
  - "Provider benchmark JSON captures wall time, status, error, and resource hints per provider."
requirements-completed:
  - PRODPROV-02
completed: 2026-05-16
---

# Phase 19-02: Provider Benchmark Summary

Safe provider benchmark tooling and docs created. No provider services started. No VPS commands run.

## Performance

- **Completed:** 2026-05-16
- **Tasks:** 4/4
- **Files modified:** 4

## Accomplishments

- Added `scripts/provider-benchmark.py` with `--stt`, `--ollama`, `--searxng`, `--all`, `--json-out`, `--timeout`, and `--skip-heavy`.
- Script runs checks serially, emits JSON, captures wall time/resource hints/errors, and uses generated silent WAV for STT active check.
- Added provider benchmark runbook with CPU-only/no-GPU constraints, serial execution, expected degraded behavior, exact commands, and approval gate.
- Added evidence template covering date, commit, host, mode, provider config, command, JSON path, `wall_time`, resource observations, statuses, and Final decision.

## Task Commits

No commits made per instruction.

## Files Created/Modified

- `scripts/provider-benchmark.py` - serial JSON provider benchmark helper; no provider startup.
- `docs/operations/provider-benchmark.md` - benchmark runbook and safe command set.
- `docs/operations/provider-benchmark-evidence-template.md` - evidence capture template.
- `.planning/phases/19-live-provider-runtime-validation/19-02-SUMMARY.md` - execution outcome and verification.

## Decisions Made

- `--skip-heavy` avoids STT model load, Ollama generation, and live metasearch query. Ollama uses `/api/tags` probe only and may degrade if service absent.
- Provider degraded/skipped states do not fail script exit; they are evidence for honest operations.
- Live VPS benchmark not run because provider startup/VPS mutation requires explicit approval.

## Deviations from Plan

- Requested root `context.md` and `plan.md` were not present in worktree. Phase plan and referenced Phase 19 context/docs/source files were read instead.

## Issues Encountered

- Initial compile failed on Windows because Python `resource` module is unavailable. Script now treats `resource` as optional and returns `max_rss_mb: null` on Windows.

## Verification

- `pwd && git branch --show-current` → `/d/khanect-wave19-02`, `wave19-02`.
- `python -m py_compile scripts/provider-benchmark.py` → pass.
- `python scripts/provider-benchmark.py --help` → pass.
- `python scripts/provider-benchmark.py --skip-heavy --all` smoke via JSON parse → mode `skip-heavy`, status counts `{'degraded': 1, 'skipped': 2}`, checks `3`.
- `test -f docs/operations/provider-benchmark.md && grep -q serial docs/operations/provider-benchmark.md && grep -q approval docs/operations/provider-benchmark.md` → pass.
- `test -f docs/operations/provider-benchmark-evidence-template.md && grep -q wall_time docs/operations/provider-benchmark-evidence-template.md && grep -q 'Final decision' docs/operations/provider-benchmark-evidence-template.md` → pass.

## Blockers / Risks

- No implementation blockers.
- Live provider resource measurements still pending approved private/VPS run with providers already running or approved startup packet.
- `--skip-heavy` smoke intentionally does not prove STT throughput or live LLM/search capacity.
