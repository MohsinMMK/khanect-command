# Beta Release Gate

**Updated:** 2026-05-16

## Purpose

Use this gate before v1.2 beta demos or any public exposure approval decision. It combines local reproducibility checks with deployed smoke checks.

## Local command

Run from repo root:

```bash
sh scripts/check-local.sh
```

Expected signals:

- `PASS compose config`
- `PASS backend regression tests`
- `PASS frontend install/tests/build`
- `Local check complete: PASS`

If local PostgreSQL/Redis are not available, backend DB tests may fail with environment errors. Start the local Compose stack or run the backend suite in the approved Compose/VPS environment before treating that as an application regression.

## Release gate command

Run against the selected Compose deployment:

```bash
python scripts/release-gate-smoke.py
```

Useful options:

```bash
python scripts/release-gate-smoke.py --skip-backup-restore
python scripts/release-gate-smoke.py --restore-drill-only --restore-drill-from-dump <path>
python scripts/release-gate-smoke.py --backup-dir <dir> --keep-backup
```

Expected output includes JSON details plus a named summary:

```text
Release gate summary
PASS health_status: ...
PASS auth_workspace: ...
PASS meeting_dashboard: ...
PASS websocket_reconnect: ...
PASS idempotency: ...
PASS failed_job: ...
PASS backup_restore: ...
```

Any `FAIL` row means beta gate is not passed.

## Evidence to save

- Command used.
- Git commit hash.
- Local `sh scripts/check-local.sh` output.
- Release gate JSON and `Release gate summary` output.
- Backup artifact path/checksum if restore drill generated one.
- Any environment exceptions with exact error text.

## Public exposure warning

Public exposure remains approval-gated. Do not make DNS, reverse proxy, firewall, TLS, or Compose public binding changes without explicit approval packet acceptance.

Relevant docs:

- `docs/operations/backend-regression-suite.md`
- `docs/operations/frontend-dependency-pin.md`
- `docs/operations/public-exposure-approval.md` if present in current docs/history
