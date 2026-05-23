#!/usr/bin/env python3
"""Upload a file to MinIO S3 with SHA256 verification.

Usage:
    scripts/minio-upload.py <file_path>

Uploads <file_path> to s3://<bucket>/backups/<filename> and verifies
SHA256 after upload. Exits 0 on success, 1 on any failure.

Required env vars:
    AWS_S3_ENDPOINT_URL    MinIO endpoint (e.g. http://127.0.0.1:9000)
    AWS_ACCESS_KEY_ID      MinIO access key
    AWS_SECRET_ACCESS_KEY  MinIO secret key
    AWS_STORAGE_BUCKET_NAME  Target bucket (e.g. khanect-prod)

Output (stdout):
    UPLOADED <filename> <size_bytes> <sha256_hex>
"""

import os
import sys


def _fail(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


# --- early validation (before any imports that may be VPS-only) ---
if len(sys.argv) != 2:
    print(f"Usage: {sys.argv[0]} <file_path>", file=sys.stderr)
    sys.exit(2)

_file_path = sys.argv[1]
if not os.path.isfile(_file_path):
    _fail(f"file not found: {_file_path}")

_missing_env = [
    v for v in ["AWS_S3_ENDPOINT_URL", "AWS_ACCESS_KEY_ID",
                "AWS_SECRET_ACCESS_KEY", "AWS_STORAGE_BUCKET_NAME"]
    if not os.getenv(v)
]
if _missing_env:
    _fail(f"missing env vars: {', '.join(_missing_env)}")

# --- imports (may only be available on VPS host) ---
import hashlib
from datetime import datetime, timezone

import boto3
import botocore.exceptions
from botocore.config import Config


def main() -> None:
    file_path = sys.argv[1]
    endpoint = os.getenv("AWS_S3_ENDPOINT_URL", "")
    access_key = os.getenv("AWS_ACCESS_KEY_ID", "")
    secret_key = os.getenv("AWS_SECRET_ACCESS_KEY", "")
    bucket = os.getenv("AWS_STORAGE_BUCKET_NAME", "")
    use_ssl = os.getenv("AWS_S3_USE_SSL", "False").lower() == "true"

    # --- local SHA256 ---
    sha256 = hashlib.sha256()
    file_size = 0
    with open(file_path, "rb") as fh:
        while chunk := fh.read(8192):
            sha256.update(chunk)
            file_size += len(chunk)
    local_sha256 = sha256.hexdigest()

    # --- boto3 client ---
    s3 = boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        use_ssl=use_ssl,
        config=Config(
            connect_timeout=10,
            read_timeout=60,
            retries={"max_attempts": 2},
        ),
    )

    # --- upload ---
    filename = os.path.basename(file_path)
    key = f"backups/{filename}"

    # --- upload ---
    try:
        s3.upload_file(
            Filename=file_path,
            Bucket=bucket,
            Key=key,
            ExtraArgs={
                "Metadata": {
                    "sha256": local_sha256,
                    "size": str(file_size),
                    "created_at": datetime.now(timezone.utc).isoformat() + "Z",
                }
            },
        )
    except botocore.exceptions.ClientError as exc:
        _fail(f"upload failed: {exc}")
    except Exception as exc:
        _fail(f"upload failed (unexpected): {exc}")

    # --- verify (head + metadata) ---
    try:
        resp = s3.head_object(Bucket=bucket, Key=key)
    except botocore.exceptions.ClientError as exc:
        _fail(f"post-upload head_object failed: {exc}")

    remote_sha256 = resp.get("Metadata", {}).get("sha256", "")
    if remote_sha256 != local_sha256:
        _fail(
            f"SHA256 mismatch — local={local_sha256} remote={remote_sha256}"
        )

    print(f"UPLOADED {filename} {file_size} {local_sha256}")


if __name__ == "__main__":
    main()
