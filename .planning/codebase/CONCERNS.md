# Codebase Concerns

**Analysis Date:** 2026-05-16

## Tech Debt

**Frontend dependency versions are unpinned `latest`:**
- Issue: `apps/web/package.json` uses `latest` for React, Vite, TypeScript, lucide-react, ws, tsx, and type packages.
- Why: Fast MVP setup.
- Impact: Fresh installs can change behavior without code changes; harder to reproduce builds.
- Fix approach: Pin concrete versions in `apps/web/package.json`, regenerate `apps/web/package-lock.json`, run `npm run build` and `npm run test:phase12`.

**Frontend test harness is minimal:**
- Issue: Only reducer smoke test exists at `apps/web/src/phase12-smoke.test.ts`; no component tests or browser E2E.
- Why: MVP focused on backend reliability and simple UI.
- Impact: UI regressions in `apps/web/src/components/MeetingDashboard.tsx` or auth/workspace flows can pass backend tests.
- Fix approach: Add Vitest/React Testing Library for reducer/component units, then Playwright or browser smoke for critical flows.

**Single large Django app:**
- Issue: `apps/api/core/` contains models, serializers, views, services, tasks, providers, commands, artifacts, search, summaries.
- Why: MVP modular monolith kept simple.
- Impact: `apps/api/core/views.py` and `apps/api/core/services.py` can grow into high-conflict files as features expand.
- Fix approach: Keep domain boundaries inside modules now; split into Django apps only when stable boundaries emerge.

**Environment example mixes local and prod placeholders:**
- Issue: `.env.example` contains local defaults and production security placeholder comments in one file.
- Why: One source for local Compose and prod Compose fallback.
- Impact: Operators could misunderstand which values are safe for production.
- Fix approach: Add `.env.local.example` and `.env.prod.example`, or document production setup in `docs/operations/` with exact required overrides.

## Known Bugs

**No confirmed active app bugs from static mapping:**
- Symptoms: None observed directly; tests were not run as part of mapping.
- Trigger: N/A.
- Workaround: Use existing backend tests and release gate before claiming production readiness.
- Root cause: Mapping was static/documentation-focused.

**Potential stdout/script environment mismatch on Windows:**
- Symptoms: Context tooling needed explicit project cwd for analysis; Git Bash/Windows path differences can affect scripts.
- Trigger: Running scripts from wrong cwd or shell.
- Workaround: Run commands from repo root `D:/Khanect Command` and prefer documented scripts.
- Root cause: Windows host path/shell semantics.

## Security Considerations

**Public exposure is live and bounded:**
- Risk: Future DNS/proxy/firewall/TLS/Caddy/Compose public-binding changes could widen the public surface beyond the approved beta path.
- Current mitigation: `infra/docker/compose.prod.yml` binds API/web to localhost; Caddy exposes `command.khanect.com`, proxies `/api/*` and `/ws/*`, and blocks public `/api/status*`.
- Recommendations: Keep prod bindings private; require explicit approval for further public route, TLS, firewall, DNS, provider runtime, or destructive VPS changes.

**Session/CSRF correctness matters:**
- Risk: Django session auth can be weakened by incorrect `DJANGO_ALLOWED_HOSTS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, cookie security, or proxy SSL header settings.
- Current mitigation: secure production placeholders in `.env.example`; production validator in `apps/api/core/management/commands/validate_production_env.py`.
- Recommendations: Run production env validation before deploy; ensure `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, SSL redirect/proxy flags match proxy setup.

**Cross-workspace isolation is critical:**
- Risk: Any endpoint that accepts `meeting`, `workspace`, or related object IDs can leak or mutate another workspace.
- Current mitigation: workspace-filtered viewsets and tests like `apps/api/core/tests/test_auth_workspace.py`.
- Recommendations: For every new view/action, add cross-workspace negative tests and use service-level validation when related objects are supplied.

**Generated docs can leak secrets if careless:**
- Risk: Mapping docs may copy env values, tokens, or URLs.
- Current mitigation: generated docs describe env var names and placeholders only; secret scan is required before commit.
- Recommendations: Never paste real `.env`; keep `.env` gitignored; run secret scan on `.planning/codebase/*.md` before commit.

## Performance Bottlenecks

**CPU-only AI providers:**
- Problem: faster-whisper and Ollama on 2 vCPU VPS can be slow under concurrent meetings.
- Measurement: No benchmark in mapping; project constraint targets 5–10 sec chunks, not sub-second streaming.
- Cause: CPU-bound STT/LLM work and small VPS resource budget.
- Improvement path: Keep work async, enforce queue concurrency/prefetch, cap model sizes, add backpressure/rate limits before public use.

**Single Celery worker concurrency:**
- Problem: Compose worker command uses `--concurrency=1` in `infra/docker/compose.local.yml`/prod snippets.
- Measurement: One worker process means slow STT/LLM can delay queued tasks if mixed queue priorities collide.
- Cause: CPU/RAM safety for small VPS.
- Improvement path: Split workers by queue if resource budget permits (`stt`, `llm`, `maintenance`), keep CPU/memory limits explicit.

**Large meeting snapshots:**
- Problem: `MeetingViewSet.snapshot` returns meeting plus segments, artifacts, jobs, decisions, action items, commands, summary, events.
- Measurement: No p95 measured.
- Cause: REST snapshot is recovery source for WebSocket reconnect.
- Improvement path: Add pagination/windowing or `since` cursors if meetings grow large; keep full snapshot for MVP only while datasets small.

## Fragile Areas

**Transactional outbox + websocket replay:**
- Why fragile: Event payloads must include `meeting_id` and match reducer expectations; missing payload fields break realtime and snapshot replay.
- Common failures: Event emitted before commit, event payload cannot be correlated, frontend reducer ignores new event type.
- Safe modification: Update `apps/api/core/services.py`, `apps/web/src/meetingReducer.ts`, and tests together.
- Test coverage: Existing tests cover many dashboard/workflow paths; add focused tests for each new event type.

**Idempotency middleware:**
- Why fragile: Replay correctness depends on request fingerprint, key scope, and safe response storage.
- Common failures: New mutating endpoint forgets header behavior or writes outside middleware expectations.
- Safe modification: Add duplicate-request tests for new POST actions.
- Test coverage: Covered by existing idempotency-related flows; extend as new endpoints are added.

**Provider circuit breaker state:**
- Why fragile: Provider calls run async and failures must not permanently poison provider state.
- Common failures: success not recorded after recovery, wrong provider name, cooldown too long/short.
- Safe modification: Use `assert_provider_available`, `record_provider_success`, and `record_provider_failure` consistently.
- Test coverage: Provider tests exist (`test_provider_foundation.py`, `test_provider_jobs.py`, `test_ollama_provider.py`, `test_searxng_provider.py`).

**Production Compose exposure:**
- Why fragile: One line in `infra/docker/compose.prod.yml` can bypass Caddy and expose API/web directly.
- Common failures: changing `127.0.0.1:8000:8000` to `8000:8000`, adding public labels, or exposing `/api/status*`.
- Safe modification: Keep Caddy as the only public entry point and require explicit approval packet for any public binding/route change.
- Test coverage: Static review/manual approval, not automated.

## Scaling Limits

**Hostinger VPS KVM 2:**
- Current capacity: 2 vCPU / 8GB RAM / 100GB disk, with resource budget reserving RAM and avoiding always-on large LLM.
- Limit: CPU-bound STT/LLM concurrency and memory pressure from models/workers.
- Symptoms at limit: Celery queue delay, provider timeouts, API latency, OOM risk.
- Scaling path: queue-specific workers, strict model selection, scheduled model loading/unloading, bigger VPS or hosted providers later.

**Redis durability:**
- Current capacity: Redis appendonly enabled with maxmemory/noeviction in Compose.
- Limit: queue/result/channel state under disk/memory pressure.
- Symptoms at limit: Celery enqueue failures or blocked writes.
- Scaling path: monitor memory, set retention, separate Redis roles if load grows.

**PostgreSQL volume:**
- Current capacity: local/prod named volume `meeting_ai_pgdata`.
- Limit: audio metadata, transcripts, outbox/events, vectors grow over time.
- Symptoms at limit: disk usage growth and query slowdown.
- Scaling path: retention policies, indexes, backups, restore tests, object storage for large media if needed.

## Dependencies at Risk

**Frontend `latest` dependencies:**
- Risk: Breaking changes arrive through fresh install.
- Impact: build/test/runtime regressions.
- Migration plan: pin versions and upgrade intentionally.

**Local provider availability:**
- Risk: Ollama/SearXNG/faster-whisper services or models may not be installed/running in target environment.
- Impact: jobs fail or circuit opens.
- Migration plan: health/status checks, provider setup docs, fallback messaging, optional hosted providers later.

## Missing Critical Features

**Production beta readiness still has honest degraded signals:**
- Problem: Public beta is live, but provider readiness remains honest-degraded/unknown for disabled or unmeasured local services; historical smoke artifacts also keep jobs/outbox readiness degraded.
- Current workaround: UI/status surface degraded provider/job/outbox states; public `/api/status*` is blocked and private operator checks carry detail.
- Blocks: Confidence for real beta users until caveats are accepted or resolved.
- Implementation complexity: Medium; classify historical rows, run approved maintenance only with backup, and keep provider runtime changes separately approved.

**Backup/restore evidence before real beta users:**
- Problem: Release gate can prove a temporary restore drill, but app readiness does not store durable backup proof.
- Current workaround: keep release-gate output, dump metadata, checksum, catalog, and temp DB cleanup evidence with release records.
- Blocks: Safe production onboarding if evidence is skipped or stale.
- Implementation complexity: Medium; add durable operator evidence record later if needed.

**Frontend E2E coverage:**
- Problem: No browser-level automated check for login/workspace/meeting/realtime UI.
- Current workaround: release gate scripts and manual UI checks.
- Blocks: confident UI changes.
- Implementation complexity: Medium; add Playwright with Docker/local API fixtures.

## Test Coverage Gaps

**Frontend components:**
- What's not tested: React rendering, forms, error states, websocket reconnect behavior in DOM.
- Risk: UI can regress while reducer smoke passes.
- Priority: High before public beta.
- Difficulty to test: Medium; needs Vitest/RTL or Playwright setup.

**Operational deployment:**
- What's not tested: Full production Compose deploy, TLS/proxy integration, backup/restore.
- Risk: local tests pass but VPS deployment fails.
- Priority: High before public exposure.
- Difficulty to test: Medium/high due VPS/proxy safety approvals.

**Performance/load:**
- What's not tested: concurrent audio chunk upload/transcription, LLM jobs, meeting snapshot growth.
- Risk: CPU-only MVP may degrade under realistic meeting load.
- Priority: Medium/high before production users.
- Difficulty to test: Medium; create synthetic load scripts with capped resource budgets.

---

*Concerns audit: 2026-05-16*
*Update as issues are fixed or new ones discovered*
