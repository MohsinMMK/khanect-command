#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

usage() {
  cat <<'EOF'
Usage: scripts/minio-init.sh [--help]

One-time MinIO bucket setup for Khanect Command.
Creates the khanect-prod bucket if it does not exist. Idempotent — safe to
run multiple times. Uses Python boto3 from the host (already installed on VPS).

Prerequisites:
  - MinIO container running (docker compose up -d minio)
  - .env file with MINIO_ROOT_USER, MINIO_ROOT_PASSWORD, AWS_* vars
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --help|-h) usage; exit 0 ;;
    *) echo "unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
  shift
done

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Source .env without auto-export, then export only MinIO vars
if [[ -f "$PROJECT_ROOT/.env" ]]; then
  # shellcheck disable=SC1091
  source "$PROJECT_ROOT/.env" 2>/dev/null || true
fi
AWS_S3_ENDPOINT_URL="${AWS_S3_ENDPOINT_URL:-}"
AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
AWS_STORAGE_BUCKET_NAME="${AWS_STORAGE_BUCKET_NAME:-}"
export AWS_S3_ENDPOINT_URL AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_STORAGE_BUCKET_NAME

# Validate all required env vars (no hardcoded defaults — must come from .env)
missing=""
[[ -z "$AWS_S3_ENDPOINT_URL" ]] && missing="$missing AWS_S3_ENDPOINT_URL"
[[ -z "$AWS_ACCESS_KEY_ID" ]] && missing="$missing AWS_ACCESS_KEY_ID"
[[ -z "$AWS_SECRET_ACCESS_KEY" ]] && missing="$missing AWS_SECRET_ACCESS_KEY"
[[ -z "$AWS_STORAGE_BUCKET_NAME" ]] && missing="$missing AWS_STORAGE_BUCKET_NAME"
if [[ -n "$missing" ]]; then
  echo "ERROR: Required env vars not set:$missing. Source .env first or set them explicitly." >&2
  exit 1
fi

echo "=== MinIO Init ==="
echo "Endpoint: $AWS_S3_ENDPOINT_URL"
echo "Bucket:   $AWS_STORAGE_BUCKET_NAME"

python3 - "$AWS_STORAGE_BUCKET_NAME" <<'PYEOF'
import sys, os, boto3, botocore.exceptions
from botocore.config import Config

bucket_name = sys.argv[1]
endpoint_url = os.getenv("AWS_S3_ENDPOINT_URL", "")
access_key = os.getenv("AWS_ACCESS_KEY_ID", "")
secret_key = os.getenv("AWS_SECRET_ACCESS_KEY", "")
use_ssl = os.getenv("AWS_S3_USE_SSL", "False").lower() == "true"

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

# Health check first
try:
    buckets = s3.list_buckets()
except Exception as exc:
    print(f"ERROR: Cannot reach MinIO at {endpoint_url}: {exc}", file=sys.stderr)
    sys.exit(1)

print(f"MinIO reachable. Existing buckets: {[b['Name'] for b in buckets.get('Buckets', [])]}")

# Create bucket if missing (idempotent)
try:
    s3.head_bucket(Bucket=bucket_name)
    print(f"Bucket '{bucket_name}' already exists. Nothing to create.")
except botocore.exceptions.ClientError as exc:
    code = exc.response["Error"]["Code"]
    if code == "404":
        s3.create_bucket(Bucket=bucket_name)
        print(f"Bucket '{bucket_name}' created.")
    else:
        print(f"ERROR: unexpected error checking bucket: {exc}", file=sys.stderr)
        sys.exit(1)

# Final verification
try:
    s3.head_bucket(Bucket=bucket_name)
    print(f"Verification OK: bucket '{bucket_name}' exists and is accessible.")
except Exception as exc:
    print(f"ERROR: post-creation verification failed: {exc}", file=sys.stderr)
    sys.exit(1)

print("=== MinIO init complete ===")
PYEOF
