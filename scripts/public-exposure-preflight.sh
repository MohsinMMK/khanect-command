#!/usr/bin/env bash
set -u

# Public exposure preflight. Read-only by default.
# No DNS, proxy, firewall, TLS, or Compose public binding mutations are executed.

DRY_RUN="${DRY_RUN:-1}"
ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
COMPOSE_FILE="$ROOT_DIR/infra/docker/compose.prod.yml"
APPROVAL_PACKET="$ROOT_DIR/docs/operations/public-exposure-approval-packet.md"
PUBLIC_PLAN="$ROOT_DIR/docs/operations/public-exposure-plan.md"
SECURITY_CHECKLIST="$ROOT_DIR/docs/operations/production-security-checklist.md"
DRY_RUN_DOC="$ROOT_DIR/docs/operations/public-exposure-dry-run.md"
ROLLBACK_DOC="$ROOT_DIR/docs/operations/public-exposure-rollback.md"
EXIT_CODE=0

say() { printf '%s\n' "$*"; }
fail() { say "FAIL: $*"; EXIT_CODE=1; }
pass() { say "PASS: $*"; }
warn() { say "WARN: $*"; }

say "public exposure preflight"
say "DRY_RUN=$DRY_RUN"
say "root=$ROOT_DIR"

if [ "$DRY_RUN" != "1" ]; then
  fail "DRY_RUN must stay 1 for this preflight; mutation mode is not implemented"
fi

for file in \
  "$COMPOSE_FILE" \
  "$APPROVAL_PACKET" \
  "$PUBLIC_PLAN" \
  "$SECURITY_CHECKLIST" \
  "$DRY_RUN_DOC" \
  "$ROLLBACK_DOC"
do
  if [ -f "$file" ]; then
    pass "required file exists: ${file#$ROOT_DIR/}"
  else
    fail "required file missing: ${file#$ROOT_DIR/}"
  fi
done

if [ -f "$APPROVAL_PACKET" ]; then
  if grep -Eiq '^Status:[[:space:]]*\*\*(accepted|approved)\*\*|Decision:[[:space:]]*(accepted|approved)' "$APPROVAL_PACKET" \
    && ! grep -Eiq '^Status:[[:space:]]*\*\*not approved\*\*|Decision:[[:space:]]*`?not approved' "$APPROVAL_PACKET"; then
    pass "approval packet accepted"
  else
    fail "approval packet not accepted; public exposure remains blocked"
  fi
fi

if command -v docker >/dev/null 2>&1; then
  if docker compose -f "$COMPOSE_FILE" config >/tmp/public-exposure-compose-config.$$ 2>/tmp/public-exposure-compose-config-err.$$; then
    pass "docker compose config validates"
  else
    fail "docker compose config failed"
    sed 's/^/  /' /tmp/public-exposure-compose-config-err.$$ 2>/dev/null || true
  fi
  rm -f /tmp/public-exposure-compose-config.$$ /tmp/public-exposure-compose-config-err.$$
else
  fail "docker command unavailable; cannot validate compose config"
fi

if grep -q '127.0.0.1:8000:8000' "$COMPOSE_FILE" && grep -q '127.0.0.1:5173:5173' "$COMPOSE_FILE"; then
  pass "api/web compose ports remain localhost-bound"
else
  fail "expected localhost-only api/web compose bindings not found"
fi

say ""
say "TODO commands for approved execution only; not executed by this script:"
say "  DNS: record current A/AAAA/CNAME values and TTL; then add/update records only after explicit approval"
say "  proxy: install/reload chosen Caddy/nginx/Traefik config only after review and approval"
say "  firewall: ufw status numbered; then allow 80/tcp and 443/tcp only after SSH preservation approval"
say "  TLS: request/renew certificate via approved HTTP-01, TLS-ALPN-01, or DNS-01 method only after approval"
say "  env: run python manage.py validate_production_env --strict --domain <app-domain> with production env"
say "  smoke: curl -I https://<app-domain>/ && curl -fsS https://<app-domain>/api/health/ after approved cutover"
say ""
say "Forbidden here: DNS changes, firewall changes, proxy activation, TLS issuance, Compose public bindings."

exit "$EXIT_CODE"
