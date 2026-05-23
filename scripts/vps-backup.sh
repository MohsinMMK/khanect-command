#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

usage() {
  cat <<'EOF'
Usage: scripts/vps-backup.sh [--dry-run] [--no-prune] [--help]

Create a PostgreSQL custom-format dump from the Docker Compose db service.

Environment:
  COMPOSE_FILE    Compose file path (default: infra/docker/compose.prod.yml)
  BACKUP_DIR      Backup directory (default: /opt/khanect/backups/meeting-ai)
  RETENTION_DAYS  Prune script-owned backups older than N days (default: 14)
  MIN_FREE_MB     Require this much free space in BACKUP_DIR filesystem (default: 2048)
EOF
}

DRY_RUN=0
PRUNE=1
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --no-prune) PRUNE=0 ;;
    --help|-h) usage; exit 0 ;;
    *) echo "unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
  shift
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

COMPOSE_FILE="${COMPOSE_FILE:-infra/docker/compose.prod.yml}"
COMPOSE_PROJECT="${COMPOSE_PROJECT:-khanect-command}"
BACKUP_DIR="${BACKUP_DIR:-/opt/khanect/backups/meeting-ai}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
MIN_FREE_MB="${MIN_FREE_MB:-2048}"
PREFIX="meeting-ai-db"
STAMP="$(date -u +%Y%m%d-%H%M%S)-$$"
FINAL_BASE="$BACKUP_DIR/$PREFIX-$STAMP"
FINAL_DUMP="$FINAL_BASE.dump"
FINAL_SHA="$FINAL_DUMP.sha256"
FINAL_META="$FINAL_DUMP.json"
LOCK_FILE="$BACKUP_DIR/.backup.lock"

log() { printf '[%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }
fail() { echo "ERROR: $*" >&2; exit 1; }

[[ -f "$COMPOSE_FILE" ]] || fail "compose file not found: $COMPOSE_FILE"
[[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] || fail "RETENTION_DAYS must be integer"
[[ "$MIN_FREE_MB" =~ ^[0-9]+$ ]] || fail "MIN_FREE_MB must be integer"

log "repo_root=$REPO_ROOT"
log "compose_file=$COMPOSE_FILE"
log "backup_dir=$BACKUP_DIR"
log "retention_days=$RETENTION_DAYS prune=$PRUNE dry_run=$DRY_RUN"

if [[ "$DRY_RUN" == "1" ]]; then
  exit 0
fi

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  fail "backup already running: $LOCK_FILE"
fi

FREE_MB="$(df -Pm "$BACKUP_DIR" | awk 'NR==2 {print $4}')"
if [[ -z "$FREE_MB" || "$FREE_MB" -lt "$MIN_FREE_MB" ]]; then
  fail "insufficient free space in $BACKUP_DIR: ${FREE_MB:-unknown}MB < ${MIN_FREE_MB}MB"
fi

TMP_DUMP="$(mktemp "$BACKUP_DIR/.${PREFIX}-${STAMP}.XXXXXX.dump.tmp")"
TMP_META="$(mktemp "$BACKUP_DIR/.${PREFIX}-${STAMP}.XXXXXX.json.tmp")"
cleanup() {
  rm -f "$TMP_DUMP" "$TMP_META"
}
trap cleanup EXIT

log "starting pg_dump custom-format backup"
docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" exec -T db sh -lc 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$TMP_DUMP"
[[ -s "$TMP_DUMP" ]] || fail "dump is empty"

log "verifying dump catalog with pg_restore -l"
docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" exec -T db sh -lc 'set -e; tmp="$(mktemp)"; trap "rm -f \"$tmp\"" EXIT; cat > "$tmp"; pg_restore -l "$tmp" >/dev/null' < "$TMP_DUMP"

SIZE_BYTES="$(wc -c < "$TMP_DUMP" | tr -d ' ')"
SHA256="$(sha256sum "$TMP_DUMP" | awk '{print $1}')"
DB_NAME="$(docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" exec -T db sh -lc 'printf "%s" "$POSTGRES_DB"')"
DB_USER="$(docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" exec -T db sh -lc 'printf "%s" "$POSTGRES_USER"')"

cat > "$TMP_META" <<EOF
{"created_at":"$(date -u +%Y-%m-%dT%H:%M:%SZ)","compose_file":"$COMPOSE_FILE","database":"$DB_NAME","user":"$DB_USER","size_bytes":$SIZE_BYTES,"sha256":"$SHA256","format":"pg_dump custom"}
EOF

if [[ -e "$FINAL_DUMP" || -e "$FINAL_SHA" || -e "$FINAL_META" ]]; then
  fail "backup target collision: $FINAL_BASE"
fi
mv -n "$TMP_DUMP" "$FINAL_DUMP"
printf '%s  %s\n' "$SHA256" "$(basename "$FINAL_DUMP")" > "$FINAL_SHA"
mv -n "$TMP_META" "$FINAL_META"
chmod 600 "$FINAL_DUMP" "$FINAL_SHA" "$FINAL_META"
trap - EXIT

log "backup_created=$FINAL_DUMP size_bytes=$SIZE_BYTES sha256=$SHA256"

if [[ "$PRUNE" == "1" && "$RETENTION_DAYS" -gt 0 ]]; then
  log "pruning script-owned backups older than $RETENTION_DAYS days"
  find "$BACKUP_DIR" -maxdepth 1 -type f \( -name "$PREFIX-*.dump" -o -name "$PREFIX-*.dump.sha256" -o -name "$PREFIX-*.dump.json" \) -mtime +"$RETENTION_DAYS" -print -delete
fi

log "backup complete"
