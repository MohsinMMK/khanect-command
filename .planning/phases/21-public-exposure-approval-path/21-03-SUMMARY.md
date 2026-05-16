# 21-03 Summary: Public Exposure Dry-Run And Rollback

Status: implemented. Public exposure remains blocked by approval gate.

## Changed Files

- `scripts/public-exposure-preflight.sh` — read-only dry-run preflight script with compose/doc checks and approval gate enforcement.
- `docs/operations/public-exposure-dry-run.md` — dry-run commands, expected output, evidence, approval gate, and forbidden mutations.
- `docs/operations/public-exposure-rollback.md` — rollback order, dry-run rehearsal checklist, and forbidden rollback shortcuts.

## Validation

- `sh -n scripts/public-exposure-preflight.sh` passed.
- `grep -q "DRY_RUN" scripts/public-exposure-preflight.sh` passed.
- Dry-run doc checks for `dry-run` and `firewall` passed.
- Rollback doc checks for `rollback` and `dry-run` passed.
- `DRY_RUN=1 bash scripts/public-exposure-preflight.sh` exited `1` as expected because approval packet status is not accepted.
- Script validated `docker compose -f infra/docker/compose.prod.yml config` successfully in dry-run.
- Script confirmed API/web compose ports remain localhost-bound.

## Safety Result

No DNS, proxy, firewall, TLS, Compose public binding, Docker destructive, or VPS mutation was executed.

## Open Blockers

- `docs/operations/public-exposure-approval-packet.md` status is `not approved`; public exposure remains no-go.
- Domain, proxy choice, TLS method, DNS access, status/admin exposure policy, and frontend static serving strategy remain approval prerequisites.
