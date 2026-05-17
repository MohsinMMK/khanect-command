# Public Exposure Evidence Index

Status: public beta exposure for `command.khanect.com` is approved and executed. This file is now the evidence index for the current bounded public beta posture and future exposure changes.

This index links v1.2 Phase 17-20 evidence, the Phase 21 approval path, and post-deployment acceptance evidence needed by `docs/operations/public-exposure-approval-packet.md`.

## Phase 17: Stabilization and Test Confidence

| Evidence | Source | Public exposure relevance |
|---|---|---|
| Frontend dependencies pinned and build verified | `.planning/phases/17-stabilization-and-test-confidence/17-01-SUMMARY.md`, `docs/operations/frontend-dependency-pin.md` | Reproducible web build baseline |
| Frontend auth/workspace/meeting/command/reconnect tests | `.planning/phases/17-stabilization-and-test-confidence/17-02-SUMMARY.md` | Core beta UI confidence before public users |
| Backend regression suite inventory | `.planning/phases/17-stabilization-and-test-confidence/17-03-SUMMARY.md`, `docs/operations/backend-regression-suite.md` | Critical-flow coverage map; caveat: local full DB suite blocked by `POSTGRES_HOST=db` DNS outside Compose |
| Release gate output/docs | `.planning/phases/17-stabilization-and-test-confidence/17-04-SUMMARY.md`, `docs/operations/beta-release-gate.md`, `scripts/release-gate-smoke.py` | Required private smoke evidence before approval |

Backend caveat to carry into approval: DB-backed pytest must be rerun in Compose/VPS or environment where PostgreSQL host resolves before treating backend regression as green.

## Phase 18: Production Operations Readiness

| Evidence | Source | Public exposure relevance |
|---|---|---|
| Backup/restore proof runbook and evidence template | `.planning/phases/18-production-operations-readiness/18-01-SUMMARY.md`, `docs/operations/backup-restore-proof.md`, `docs/operations/backup-restore-evidence-template.md` | Restore drill required before exposure; live proof not executed by docs-only plan |
| Media/audio retention policy and dry-run command | `.planning/phases/18-production-operations-readiness/18-02-SUMMARY.md`, `docs/operations/media-retention-policy.md`, `apps/api/core/management/commands/media_retention.py` | Real user uploads require backup-before-delete and accepted retention policy |
| Durable outbox dispatcher | `.planning/phases/18-production-operations-readiness/18-03-SUMMARY.md`, `docs/operations/outbox-dispatcher.md`, `apps/api/core/outbox.py` | Realtime event delivery resilience before public WebSocket users |
| Beta readiness status/release gate | `.planning/phases/18-production-operations-readiness/18-04-SUMMARY.md`, `docs/operations/beta-operations-readiness.md`, `scripts/release-gate-smoke.py` | `/api/status/` readiness gives operator go/no-go data |

## Phase 19: Live Provider Runtime Validation

| Evidence | Source | Public exposure relevance |
|---|---|---|
| Provider runtime mode | `.planning/phases/19-live-provider-runtime-validation/19-01-SUMMARY.md`, `docs/operations/provider-runtime-mode.md` | Default is honest-degraded; Ollama/SearXNG disabled unless separately approved |
| Provider benchmark tooling/template | `.planning/phases/19-live-provider-runtime-validation/19-02-SUMMARY.md`, `docs/operations/provider-benchmark.md`, `docs/operations/provider-benchmark-evidence-template.md`, `scripts/provider-benchmark.py` | CPU-only provider capacity evidence path; live VPS measurements need approval |
| Provider failure/recovery tests/runbook | `.planning/phases/19-live-provider-runtime-validation/19-03-SUMMARY.md`, `docs/operations/provider-failure-recovery.md` | ProviderHealth, JobRun, and status readiness behavior documented/tested with mocks |
| Provider operating limits/demo readiness | `.planning/phases/19-live-provider-runtime-validation/19-04-SUMMARY.md`, `docs/operations/provider-operating-limits.md`, `docs/operations/demo-readiness.md` | No GPU/paid-API latency promises; async 5-10 sec CPU chunks only |

Provider approval caveat: public copy and demo script must not claim live AI/search when provider state is disabled, unknown, degraded, or circuit-open.

## Phase 20: Product Beta UX

| Evidence | Source | Public exposure relevance |
|---|---|---|
| Meeting memory/search UX | `.planning/phases/20-product-beta-ux/20-01-SUMMARY.md`, `apps/web/src/components/MeetingMemorySearch.tsx` | Users can find transcript, decisions, actions, summaries, artifacts, commands in current snapshot |
| Artifact preview/copy/download UX | `.planning/phases/20-product-beta-ux/20-02-SUMMARY.md`, `apps/web/src/components/ArtifactPanel.tsx` | Users see honest preview/download availability for Mermaid, chart JSON, PPTX outline |
| Command examples/status/degraded messaging | `.planning/phases/20-product-beta-ux/20-03-SUMMARY.md`, `apps/web/src/components/CommandPanel.tsx` | Commands explain queued CPU work and degraded provider states |
| Beta user/operator docs | `.planning/phases/20-product-beta-ux/20-04-SUMMARY.md`, `docs/user/beta-user-guide.md`, `docs/operations/beta-user-support.md`, `docs/operations/demo-readiness.md` | User/support docs explain CPU-only limits, degraded states, and no-go criteria |

## Cross-Cutting Public Exposure Docs

- `docs/operations/public-exposure-plan.md` - DNS/proxy/TLS/firewall plan and rollback draft.
- `docs/operations/production-security-checklist.md` - production env/security checklist.
- `docs/operations/beta-operations-readiness.md` - beta operator go/no-go table.
- `docs/operations/demo-readiness.md` - demo checklist and approval-gated public exposure reminder.
- `docs/operations/production-beta-status.md` - current live deployment status and readiness caveats.
- `docs/operations/production-beta-qa-script.md` - repeatable public beta QA script.

## Current Deployment Evidence

- Domain: `command.khanect.com`.
- DNS: Hostinger `command` A record points to `194.164.149.3`; AAAA intentionally deferred.
- Proxy/TLS: Caddy automatic HTTPS.
- Frontend: static bundle served from `/opt/khanect/public/command.khanect.com/dist`.
- API/WebSocket: Caddy proxies `/api/*` and `/ws/*` to `127.0.0.1:8000`.
- Public status policy: `/api/status*` blocked with HTTP 403; `/api/health/` public.
- App path: `/opt/khanect/projects/command`; Compose project `khanect-command`.
- Latest acceptance: production env validation passed; release gate passed; browser QA verified login, meeting creation, transcript entry, Agent War Room workflow, approval rejection, refresh persistence, and mobile viewport.

## Current Decision

Public exposure decision: **approved and executed for `command.khanect.com`**.

Further public mutations executed by this evidence update: **none**.
