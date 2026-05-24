# M1 MinIO Correctness Review

**Date:** 2026-05-24
**Reviewer:** subagent (caveman)
**Scope:** `infra/docker/compose.prod.yml`, `.env.example`, `scripts/minio-init.sh`, `docs/operations/minio-setup.md`
**Plan reference:** `docs/implementation/phase-a/phase-a-plan.md` (tasks 1-2), `docs/implementation/phase-a/m1-minio-implementation.md`

---

## Verdict: ✅ Safe to proceed — no blockers

Implementation is functionally correct. Zero regressions. Init script handles all edge cases. Ports and credentials properly scoped. 5 warnings below, none urgent.

---

## Correct (confirmed with evidence)

| Check | Evidence |
|-------|----------|
| Ports localhost-only | `compose.prod.yml:126-127` — `127.0.0.1:9000:9000` + `127.0.0.1:9001:9001` |
| env_file pattern matches existing services | `compose.prod.yml:119-122` — identical to db (lines 8-10), redis (none — redis uses no env_file), api (lines 49-52), worker (lines 71-74) |
| Healthcheck endpoint correct | `compose.prod.yml:129` — `/minio/health/live` is MinIO's documented liveness endpoint |
| Healthcheck interval/timeout/retries consistent | 15s/5s/5 — matches api service (line 59-61), db uses 10s/5s/5 |
| Resource limits reasonable | 512MB / 0.50 CPU — doc confirms idle ~200MB. Compare: redis 384MB/0.25, worker 1024MB/0.50 |
| No port conflicts | Existing services: api:8000, web:5173. Firecrawl:3002. Hermes:8642. Caddy:80/443. Ports 9000/9001 free. |
| Init script follows `vps-backup.sh` conventions | `minio-init.sh:2-3` — `set -Eeuo pipefail`, `umask 077`. Same usage/arg parsing pattern. Same `SCRIPT_DIR`/project-root resolution. |
| Init script handles MinIO down | `minio-init.sh:60-66` — `list_buckets()` wrapped in try/except, exits 1 with error message |
| Init script handles wrong credentials | Same block — boto3 raises on bad auth, caught by except |
| Init script handles existing bucket (idempotent) | `minio-init.sh:72-81` — `head_bucket()` → 404 → create, else "already exists" |
| Init script validates required env vars | `minio-init.sh:43-46` — exits 1 if `AWS_SECRET_ACCESS_KEY` is empty |
| Init script verifies bucket after creation | `minio-init.sh:84-89` — `head_bucket()` post-creation with error handling |
| `.env` in `.gitignore` | `.gitignore:8` — `**/.env` pattern present |
| Zero Python code references S3/MinIO | `grep` across all `*.py` — no matches. No django-storages, no boto3 imports. Zero regression risk. |
| Volume persisted | `compose.prod.yml:141` — `minio_data:` in volumes section; `compose.prod.yml:123` — mounted at `/data` |
| `restart: unless-stopped` | `compose.prod.yml:117` — matches all other services |
| MinIO command binds console to `:9001` inside container | `compose.prod.yml:118` — `--console-address ":9001"` — correct, port mapping restricts to localhost externally |
| Setup docs cover full VPS workflow | `minio-setup.md` — 7 steps: code sync → credentials → start → init → health → console → verify. Troubleshooting table covers 5 common failures. |

---

## Warning (5 items)

### W1: Unpinned MinIO image tag — `minio/minio:latest`
**File:** `infra/docker/compose.prod.yml:116`
**Severity:** Warning
**Confidence:** High

Phase A plan (`docs/implementation/phase-a/phase-a-plan.md:13`) says `minio/minio:RELEASE.2025-09-14T16-31-28Z (or latest stable)`. Implementation uses `latest` — a rolling tag. All other services pin versions: `pgvector/pgvector:pg16`, `redis:7.4-alpine`.

**Risk:** `docker compose pull` or image cleanup could pull breaking MinIO changes. MinIO has had breaking config/API changes in minor releases.

**Mitigation:** Currently working on VPS. Pin to a specific release tag like `minio/minio:RELEASE.2025-09-14T16-31-28Z` before production backups go live.

---

### W2: Volume naming inconsistent with existing convention
**File:** `infra/docker/compose.prod.yml:141`
**Severity:** Nit
**Confidence:** High

Existing volumes: `meeting_ai_pgdata`, `meeting_ai_redisdata`. New volume: `minio_data` — missing `meeting_ai_` prefix.

**Impact:** Cosmetic only. Docker scopes volumes by project name so no collision risk. But inconsistent naming makes `docker volume ls` harder to parse.

---

### W3: AWS_* env vars propagate to all containers
**Files:** `.env.example:70-75`, `compose.prod.yml:119-122`
**Severity:** Warning (future risk)
**Confidence:** Medium

All 7 `AWS_*`/`MINIO_*` vars from `.env.example` are injected into db, redis, api, worker, web, and minio containers because they share the same `env_file` block. Currently harmless — no Python code reads these vars. Django has no `django-storages` installed.

**Risk:** When Phase A tasks 3-4 are implemented (django-storages + S3 storage backends), Django will auto-discover `AWS_*` env vars and may activate S3 storage unexpectedly — potentially breaking local dev or causing writes to wrong bucket.

**Mitigation:** When adding django-storages, gate S3 storage behind `USE_S3_STORAGE=1` (as planned in `docs/implementation/phase-a/phase-a-plan.md` task 5). Ensure default is off.

---

### W4: Compose project `name` field mismatch with VPS reality
**File:** `infra/docker/compose.prod.yml:1`
**Severity:** Warning (pre-existing, not introduced by M1)
**Confidence:** High

File declares `name: khanect-meeting-ai`. AGENTS.md reports running containers with `khanect-command-*` prefix, volume `khanect-command_command_pgdata`. This means VPS runs with `-p khanect-command` override or a different compose file.

**Impact on MinIO:** MinIO container name on VPS is `khanect-command-minio-1` (per verified state) — not affected by file's `name:` field because VPS overrides it. MinIO data volume would be `khanect-command_minio_data` on VPS, consistent with other VPS volumes.

**Recommendation:** Either align the file's `name:` to `khanect-command` or document the `-p` override explicitly.

---

### W5: `depends_on: minio` not added to api/worker
**File:** `infra/docker/compose.prod.yml`
**Severity:** Warning (deferred, correct for M1 scope)
**Confidence:** High

Plan (`docs/implementation/phase-a/phase-a-plan.md:22`) specifies: "Add `minio` to `api` and `worker` `depends_on` (at minimum `service_started`)". Implementation did not add this.

**Assessment:** Correct for M1 scope — no Django code touches MinIO yet. Adding `depends_on` now would create unnecessary startup coupling with no benefit. Should be added when Phase A tasks 3-4 are implemented and api/worker actually need MinIO.

---

## Notes (4 items)

### N1: `AWS_S3_USE_SSL=False` is string, not boolean
**File:** `.env.example:74`
**Severity:** Note
**Confidence:** High

Environment variables are always strings. `"False"` (non-empty string) is truthy in Python. Future Django code using `os.getenv("AWS_S3_USE_SSL", "False")` would get `"False"` which evaluates to `True` in boolean context.

**Fix when needed:** Use `env_bool("AWS_S3_USE_SSL", False)` as planned in `docs/implementation/phase-a/phase-a-plan.md:57` (`AWS_S3_USE_SSL = env_bool(...)`). The init script hardcodes `use_ssl=False` (line 56) so it's unaffected.

---

### N2: Init script uses boto3 instead of plan's `mc` approach
**File:** `scripts/minio-init.sh:55-95`
**Severity:** Note (acceptable deviation)
**Confidence:** High

Plan (`docs/implementation/phase-a/phase-a-plan.md:101-103`) specified `mc` (MinIO Client) via Docker for bucket init. Implementation uses Python boto3 inline.

**Tradeoffs:**
- boto3: Simpler — no Docker dependency, no network attachment complexity. Requires `boto3` on host (already on VPS).
- mc: MinIO-native, supports bucket policies, versioning config, etc. Requires Docker or binary install.

**Assessment:** boto3 approach is simpler for current scope (single bucket create). If future needs bucket policies, versioning, or lifecycle rules, switch to mc or use boto3's more advanced APIs.

---

### N3: `AWS_S3_ENDPOINT_URL` differs between plan and implementation
**Files:** `.env.example:72`, `docs/implementation/phase-a/phase-a-plan.md:33`
**Severity:** Note
**Confidence:** High

Plan: `http://minio:9000` (Docker service name — for in-container access).
Implementation: `http://127.0.0.1:9000` (localhost — for host access).

**Assessment:** Implementation is correct for current scope — init script runs on host. When Phase A task 4 adds Django storage backends, the `settings.py` will need `http://minio:9000` for in-container access. Two options:
1. Use `http://minio:9000` in `.env` and `http://127.0.0.1:9000` as fallback in init script
2. Separate vars: `AWS_S3_ENDPOINT_URL` for Django, hardcode `127.0.0.1:9000` in host scripts

Current implementation works. Document this distinction when adding Django integration.

---

### N4: `AWS_S3_ADDRESSING_STYLE=path` omitted
**Files:** `.env.example`, `docs/implementation/phase-a/phase-a-plan.md:38`
**Severity:** Note
**Confidence:** Medium

Plan includes `AWS_S3_ADDRESSING_STYLE=path`. Implementation omits it. For MinIO with boto3, path-style addressing is the default when using a custom endpoint URL (boto3 detects non-AWS endpoints and switches to path-style automatically). Explicit setting is belt-and-suspenders.

**Recommendation:** Add when django-storages is integrated (Phase A task 4).

---

## Checksums

| Property | Value |
|----------|-------|
| Files changed | 4 (3 code/config + 1 doc) |
| Lines added | ~300 total |
| Existing files modified | 2 (`compose.prod.yml` +22, `.env.example` +9) |
| New files created | 2 (`minio-init.sh` 96L, `minio-setup.md` 171L) |
| Regressions | 0 |
| Blockers | 0 |
| Warnings | 5 |
| Notes | 4 |
