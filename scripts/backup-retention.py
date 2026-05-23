#!/usr/bin/env python3
"""MinIO backup retention — keep 7 daily + 4 weekly dumps.

Scans s3://<bucket>/backups/ for objects matching the pattern
  meeting-ai-db-YYYYmmdd-*.dump
Groups them by date prefix, then prunes:
  - Keep  7 most recent distinct dates (daily)
  - Keep  4 most recent distinct ISO weeks from older dates (weekly)
  - Delete all other objects (dump + sha256 + json) for pruned dates.

Required env vars:
    AWS_S3_ENDPOINT_URL, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY,
    AWS_STORAGE_BUCKET_NAME, AWS_S3_USE_SSL (optional, default False)

Output (stdout):
    RETENTION applied: <kept> kept, <pruned> pruned
"""

import os
import sys


def _fail(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


# --- early validation (before any imports that may be VPS-only) ---
_missing_env = [
    v for v in ["AWS_S3_ENDPOINT_URL", "AWS_ACCESS_KEY_ID",
                "AWS_SECRET_ACCESS_KEY", "AWS_STORAGE_BUCKET_NAME"]
    if not os.getenv(v)
]
if _missing_env:
    _fail(f"missing env vars: {', '.join(_missing_env)}")

# --- imports (may only be available on VPS host) ---
import re
from collections import defaultdict
from datetime import date, datetime

import boto3
import botocore.exceptions
from botocore.config import Config

DAILY_KEEP = 7
WEEKLY_KEEP = 4
PREFIX_PATTERN = re.compile(
    r"^backups/meeting-ai-db-(\d{8})-.*\.(dump|sha256|json)$"
)


def iso_week(d: date) -> tuple[int, int]:
    """Return (year, week) for ISO calendar."""
    iso = d.isocalendar()
    return (iso[0], iso[1])


def main() -> None:
    endpoint = os.getenv("AWS_S3_ENDPOINT_URL", "")
    access_key = os.getenv("AWS_ACCESS_KEY_ID", "")
    secret_key = os.getenv("AWS_SECRET_ACCESS_KEY", "")
    bucket = os.getenv("AWS_STORAGE_BUCKET_NAME", "")
    use_ssl = os.getenv("AWS_S3_USE_SSL", "False").lower() == "true"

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

    # --- list all backup objects ---
    objects_by_date: dict[date, list[str]] = defaultdict(list)

    paginator = s3.get_paginator("list_objects_v2")
    try:
        pages = paginator.paginate(Bucket=bucket, Prefix="backups/")
    except botocore.exceptions.ClientError as exc:
        _fail(f"list_objects failed: {exc}")

    for page in pages:
        for obj in page.get("Contents", []):
            key = obj["Key"]
            m = PREFIX_PATTERN.match(key)
            if not m:
                continue
            date_str = m.group(1)
            try:
                d = datetime.strptime(date_str, "%Y%m%d").date()
            except ValueError:
                continue
            objects_by_date[d].append(key)

    if not objects_by_date:
        print("RETENTION nothing to prune (no backup objects found)")
        return

    # --- sort dates descending ---
    sorted_dates = sorted(objects_by_date.keys(), reverse=True)

    # --- daily: 7 most recent distinct dates ---
    daily_dates = set(sorted_dates[:DAILY_KEEP])

    # --- weekly: from the OLDER dates, group by ISO week, keep 4 most recent ---
    older_dates = [d for d in sorted_dates if d not in daily_dates]
    weeks: dict[tuple[int, int], date] = {}
    for d in older_dates:
        iw = iso_week(d)
        if iw not in weeks or d > weeks[iw]:
            weeks[iw] = d

    sorted_weeks = sorted(weeks.keys(), reverse=True)
    weekly_dates: set[date] = set()
    for iw in sorted_weeks[:WEEKLY_KEEP]:
        weekly_dates.add(weeks[iw])

    keep_dates = daily_dates | weekly_dates

    # --- prune ---
    pruned = 0
    for d in sorted_dates:
        if d in keep_dates:
            continue
        for key in objects_by_date[d]:
            try:
                s3.delete_object(Bucket=bucket, Key=key)
                pruned += 1
            except botocore.exceptions.ClientError as exc:
                print(
                    f"WARNING: failed to delete {key}: {exc}",
                    file=sys.stderr,
                )

    kept = sum(len(objects_by_date[d]) for d in keep_dates)
    print(f"RETENTION applied: {kept} kept, {pruned} pruned "
          f"(daily_dates={len(daily_dates)} weekly_dates={len(weekly_dates)})")


if __name__ == "__main__":
    main()
