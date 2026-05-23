#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

usage() {
  cat <<'EOF'
Usage: scripts/restore-test.sh [--help]

Fetch latest database dump from MinIO backups/, restore to temporary DB,
verify row counts for key tables, output JSON result. Exits 0 on success.

Prerequisites:
  - MinIO running at $AWS_S3_ENDPOINT_URL
  - Docker Compose services (db) available
  - .env with MinIO + DB credentials sourced

Output (stdout):
  JSON object with status, table counts, sha256 result, dump file name.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --help|-h) usage; exit 0 ;;
    *) echo "unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
  shift
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

log() { printf '[%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }
fail() { echo "ERROR: $*" >&2; exit 1; }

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

COMPOSE_FILE="${COMPOSE_FILE:-infra/docker/compose.prod.yml}"
COMPOSE_PROJECT="${COMPOSE_PROJECT:-khanect-command}"
COMPOSE_ARGS="-p $COMPOSE_PROJECT -f $COMPOSE_FILE"
PREFIX="meeting-ai-db"
RESTORE_DB="restore_test"

log "compose_file=$COMPOSE_FILE compose_project=$COMPOSE_PROJECT"

# --- Temp dir for downloads ---
TEMP_DIR="$(mktemp -d)"
META_FILE="$TEMP_DIR/meta.json"
cleanup() {
  log "cleanup: removing $TEMP_DIR"
  rm -rf "$TEMP_DIR"
  docker compose $COMPOSE_ARGS exec -T db \
    sh -c "dropdb -U \"\$POSTGRES_USER\" --if-exists $RESTORE_DB" 2>/dev/null || true
}
trap cleanup EXIT

# --- Step 1: Download latest dump + verify SHA256 (Python) ---
log "listing & downloading latest backup from MinIO"

python3 - "$TEMP_DIR" "$PREFIX" "$META_FILE" <<'PYEOF'
import hashlib
import json
import os
import re
import sys

import boto3
import botocore.exceptions
from botocore.config import Config

(
    temp_dir, prefix, meta_file,
) = sys.argv[1:4]

endpoint_url = os.getenv("AWS_S3_ENDPOINT_URL", "")
access_key = os.getenv("AWS_ACCESS_KEY_ID", "")
secret_key = os.getenv("AWS_SECRET_ACCESS_KEY", "")
bucket = os.getenv("AWS_STORAGE_BUCKET_NAME", "")
use_ssl = os.getenv("AWS_S3_USE_SSL", "False").lower() == "true"

if not all([endpoint_url, access_key, secret_key, bucket]):
    print("ERROR: missing required MinIO env vars", file=sys.stderr)
    sys.exit(1)
s3 = boto3.client(
    "s3",
    endpoint_url=endpoint_url,
    aws_access_key_id=access_key,
    aws_secret_access_key=secret_key,
    use_ssl=use_ssl,
    config=Config(
        connect_timeout=10,
        read_timeout=60,
        retries={"max_attempts": 2},
    ),
)

dump_pattern = re.compile(
    rf"^backups/{re.escape(prefix)}-(\d{{8}}-\d{{6}})-\d+\.dump$"
)

latest_key = None
latest_ts = ""

paginator = s3.get_paginator("list_objects_v2")
for page in paginator.paginate(Bucket=bucket, Prefix="backups/"):
    for obj in page.get("Contents", []):
        m = dump_pattern.match(obj["Key"])
        if not m:
            continue
        ts = m.group(1)
        if ts > latest_ts:
            latest_ts = ts
            latest_key = obj["Key"]

if not latest_key:
    print("ERROR: no backup dump found in MinIO", file=sys.stderr)
    sys.exit(1)

dump_filename = os.path.basename(latest_key)
sha_key = latest_key + ".sha256"

dump_path = os.path.join(temp_dir, dump_filename)
sha_path = os.path.join(temp_dir, dump_filename + ".sha256")

print(f"LATEST {latest_key}", flush=True)

# Download dump
s3.download_file(bucket, latest_key, dump_path)

# Download + verify SHA256
sha256_ok = False
try:
    s3.download_file(bucket, sha_key, sha_path)
    with open(sha_path) as fh:
        line = fh.readline().strip()
        expected_sha, _ = line.split(None, 1)
    sha = hashlib.sha256()
    with open(dump_path, "rb") as fh:
        while chunk := fh.read(8192):
            sha.update(chunk)
    if sha.hexdigest() == expected_sha:
        sha256_ok = True
except (botocore.exceptions.ClientError, FileNotFoundError, ValueError):
    pass

# Write metadata JSON for bash to read
meta = {
    "dump_key": latest_key,
    "dump_file": dump_filename,
    "sha256_ok": sha256_ok,
}
with open(meta_file, "w") as fh:
    json.dump(meta, fh)

print("VERIFY sha256_ok=" + str(sha256_ok), flush=True)
sys.exit(0)
PYEOF

# Parse metadata
SHA256_OK="$(python3 -c "import json; print(json.load(open('$META_FILE'))['sha256_ok'])")"
DUMP_FILE="$(python3 -c "import json; print(json.load(open('$META_FILE'))['dump_file'])")"
DUMP_PATH="$TEMP_DIR/$DUMP_FILE"

if [[ ! -f "$DUMP_PATH" ]]; then
  fail "dump file not found after download: $DUMP_PATH"
fi

log "downloaded $DUMP_FILE  sha256_ok=$SHA256_OK"

# --- Step 2: Verify dump catalog ---
log "verifying dump catalog"
docker compose $COMPOSE_ARGS exec -T db sh -c \
  "set -e; tmp=\"\$(mktemp)\"; trap 'rm -f \"\$tmp\"' EXIT; cat > \"\$tmp\"; pg_restore -l \"\$tmp\" >/dev/null" < "$DUMP_PATH"

# --- Step 3: Create temp DB and restore ---
log "creating temp DB: $RESTORE_DB"
docker compose $COMPOSE_ARGS exec -T db sh -c \
  "dropdb -U \"\$POSTGRES_USER\" --if-exists $RESTORE_DB 2>/dev/null; createdb -U \"\$POSTGRES_USER\" $RESTORE_DB"

log "restoring dump to $RESTORE_DB"
docker compose $COMPOSE_ARGS exec -T db sh -c \
  "pg_restore -U \"\$POSTGRES_USER\" -d $RESTORE_DB --no-owner --no-privileges" < "$DUMP_PATH"

# --- Step 4: Row-count verification ---
log "verifying row counts"

TABLES=(
  "core_workspace"
  "core_meeting"
  "core_transcriptsegment"
  "core_jobrun"
  "core_outboxevent"
  "core_providerhealth"
  "core_audiochunk"
)

declare -A TABLE_COUNTS
COUNT_OK=true

for tbl in "${TABLES[@]}"; do
  count="$(docker compose $COMPOSE_ARGS exec -T db sh -c \
    "psql -U \"\$POSTGRES_USER\" -d $RESTORE_DB -tAc \"SELECT COUNT(*) FROM $tbl\"" 2>/dev/null || echo "ERROR")"
  count="${count// /}"
  TABLE_COUNTS["$tbl"]="$count"
  if [[ "$count" == "ERROR" ]]; then
    log "WARNING: table $tbl query failed"
    COUNT_OK=false
  elif ! [[ "$count" =~ ^[0-9]+$ ]]; then
    log "WARNING: table $tbl returned non-numeric: $count"
    COUNT_OK=false
  else
    log "  $tbl: $count rows"
  fi
done

# --- Step 5: Build JSON result ---
RESTORED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

# Determine overall status
STATUS="ok"
if [[ "$SHA256_OK" != "True" ]]; then
  STATUS="failed"
fi
if [[ "$COUNT_OK" != "true" ]]; then
  STATUS="failed"
fi

# Build JSON
TABLE_JSON=""
for tbl in "${TABLES[@]}"; do
  [[ -n "$TABLE_JSON" ]] && TABLE_JSON="$TABLE_JSON,"
  TABLE_JSON="$TABLE_JSON\"$tbl\":${TABLE_COUNTS[$tbl]}"
done

cat <<JSON_OUT
{
  "status": "$STATUS",
  "tables": {$TABLE_JSON},
  "sha256_ok": $SHA256_OK,
  "dump_file": "$DUMP_FILE",
  "restored_at": "$RESTORED_AT"
}
JSON_OUT

if [[ "$STATUS" == "ok" ]]; then
  log "restore-test: PASSED"
  exit 0
else
  log "restore-test: FAILED"
  exit 1
fi
