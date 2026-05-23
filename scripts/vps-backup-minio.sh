#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

usage() {
  cat <<'EOF'
Usage: scripts/vps-backup-minio.sh [--dry-run] [--no-upload] [--no-retention] [--help]

Wrapper around scripts/vps-backup.sh that adds MinIO upload and retention.
Runs on VPS host. Requires Python 3 + boto3 on host (already on VPS).

Flow:
  1. Call vps-backup.sh --no-prune to create dump + sha256 + json.
  2. Upload .dump, .sha256, .json to MinIO backups/ prefix.
  3. Apply retention policy (7 daily + 4 weekly) in MinIO.
  4. Prune local dumps older than 48h (keep last 2 for fast restore).

Environment:
  COMPOSE_FILE        Compose file path (default: infra/docker/compose.prod.yml)
  COMPOSE_PROJECT      Compose project name (default: khanect-command)
  BACKUP_DIR           Backup directory (default: /opt/khanect/backups/meeting-ai)
  LOCAL_RETENTION_HOURS  Prune local dumps older than N hours (default: 48)
EOF
}

DRY_RUN=0
UPLOAD=1
RETENTION=1
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --no-upload) UPLOAD=0 ;;
    --no-retention) RETENTION=0 ;;
    --help|-h) usage; exit 0 ;;
    *) echo "unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
  shift
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

COMPOSE_FILE="${COMPOSE_FILE:-infra/docker/compose.prod.yml}"
COMPOSE_PROJECT="${COMPOSE_PROJECT:-khanect-command}"
BACKUP_DIR="${BACKUP_DIR:-/opt/khanect/backups/meeting-ai}"
LOCAL_RETENTION_HOURS="${LOCAL_RETENTION_HOURS:-48}"
PREFIX="meeting-ai-db"

log() { printf '[%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }
fail() { echo "ERROR: $*" >&2; exit 1; }

if [[ "$DRY_RUN" == "1" ]]; then
  log "compose_file=$COMPOSE_FILE compose_project=$COMPOSE_PROJECT"
  log "backup_dir=$BACKUP_DIR upload=$UPLOAD retention=$RETENTION dry_run=$DRY_RUN"
  exit 0
fi

# Source .env without auto-export, then export only MinIO vars
if [[ -f "$PROJECT_ROOT/.env" ]]; then
  # shellcheck disable=SC1091
  source "$PROJECT_ROOT/.env" 2>/dev/null || true
fi
export AWS_S3_ENDPOINT_URL="${AWS_S3_ENDPOINT_URL:-}"
export AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
export AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
export AWS_STORAGE_BUCKET_NAME="${AWS_STORAGE_BUCKET_NAME:-}"

# Validate MinIO env vars
missing=""
[[ -z "${AWS_S3_ENDPOINT_URL:-}" ]] && missing="$missing AWS_S3_ENDPOINT_URL"
[[ -z "${AWS_ACCESS_KEY_ID:-}" ]] && missing="$missing AWS_ACCESS_KEY_ID"
[[ -z "${AWS_SECRET_ACCESS_KEY:-}" ]] && missing="$missing AWS_SECRET_ACCESS_KEY"
[[ -z "${AWS_STORAGE_BUCKET_NAME:-}" ]] && missing="$missing AWS_STORAGE_BUCKET_NAME"
if [[ -n "$missing" ]]; then
  fail "Required env vars not set:$missing. Source .env first."
fi

[[ -f "$COMPOSE_FILE" ]] || fail "compose file not found: $COMPOSE_FILE"
[[ "$LOCAL_RETENTION_HOURS" =~ ^[0-9]+$ ]] || fail "LOCAL_RETENTION_HOURS must be integer"

log "compose_file=$COMPOSE_FILE compose_project=$COMPOSE_PROJECT"
log "backup_dir=$BACKUP_DIR upload=$UPLOAD retention=$RETENTION dry_run=$DRY_RUN"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

# Lock is handled by vps-backup.sh (flock). Upload/retention are idempotent.
# Systemd Type=oneshot prevents concurrent timer runs.

# --- Step 1: Create local dump ---
log "running vps-backup.sh --no-prune"
"$SCRIPT_DIR/vps-backup.sh" --no-prune

# Find the most recently created dump/sha/json triplet (by newest .dump)
LATEST_DUMP="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name "$PREFIX-*.dump" -printf '%T@ %p\0' 2>/dev/null | sort -zrn | head -z -n1 | cut -z -d' ' -f2- | tr '\0' '\n')"

if [[ -z "$LATEST_DUMP" || ! -f "$LATEST_DUMP" ]]; then
  fail "no dump found after vps-backup.sh"
fi

LATEST_BASE="${LATEST_DUMP%.dump}"
LATEST_SHA="${LATEST_DUMP}.sha256"
LATEST_META="${LATEST_DUMP}.json"

log "latest dump: $LATEST_DUMP"

# --- Step 2: Upload to MinIO ---
if [[ "$UPLOAD" == "1" ]]; then
  for f in "$LATEST_DUMP" "$LATEST_SHA" "$LATEST_META"; do
    if [[ -f "$f" ]]; then
      log "uploading $f"
      python3 "$SCRIPT_DIR/minio-upload.py" "$f"
    else
      log "WARNING: companion file missing, skipping: $f"
    fi
  done
fi

# --- Step 3: MinIO retention ---
if [[ "$RETENTION" == "1" ]]; then
  log "applying MinIO retention policy"
  python3 "$SCRIPT_DIR/backup-retention.py"
fi

# --- Step 4: Prune local dumps older than LOCAL_RETENTION_HOURS ---
log "pruning local dumps older than $LOCAL_RETENTION_HOURS hours (keeping last 2)"

LOCAL_CUTOFF="$(date -u -d "${LOCAL_RETENTION_HOURS} hours ago" +%s)"

# Find all dump files with their mtime, sort by date descending
LOCAL_DUMPS=()
while IFS= read -r -d '' f; do
  LOCAL_DUMPS+=("$f")
done < <(find "$BACKUP_DIR" -maxdepth 1 -type f -name "$PREFIX-*.dump" -printf '%T@ %p\0' 2>/dev/null | sort -zrn | cut -z -d' ' -f2- | tr '\0' '\n' && true)

# Keep last 2 dumps regardless of age
KEEP=2
LOCAL_PRUNE_COUNT=0
for i in "${!LOCAL_DUMPS[@]}"; do
  if [[ $i -lt $KEEP ]]; then
    continue
  fi
  dump="${LOCAL_DUMPS[$i]}"
  mtime="$(stat -c %Y "$dump" 2>/dev/null || echo 0)"
  if [[ "$mtime" -lt "$LOCAL_CUTOFF" ]]; then
    base="${dump%.dump}"
    log "pruning: rm $dump $base.sha256 $base.json"
    rm -f "$dump" "${base}.sha256" "${base}.json"
    LOCAL_PRUNE_COUNT=$((LOCAL_PRUNE_COUNT + 1))
  fi
done
log "local pruned: $LOCAL_PRUNE_COUNT files"

log "backup-minio complete"
