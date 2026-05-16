"""Cheap system status helpers for liveness/readiness endpoints."""
from __future__ import annotations

import time
from typing import Any

from django.conf import settings
from django.db import connection
from django.db.models import Count
from django.utils import timezone

from config.celery import app as celery_app

from .logging import duration_ms, safe_error
from .models import JobRun, OutboxEvent, ProviderHealth

EXPECTED_PROVIDERS = ["faster-whisper", "ollama", "searxng"]
CORE_QUEUES = ["default", "stt", "llm", "research", "artifacts", "outbox", "maintenance"]


def check_database() -> dict[str, Any]:
    started = time.perf_counter()
    try:
        with connection.cursor() as cursor:
            cursor.execute("select 1")
            ok = cursor.fetchone()[0] == 1
        return {"status": "ok" if ok else "down", "latency_ms": duration_ms(started)}
    except Exception as exc:
        return {"status": "down", "latency_ms": duration_ms(started), "error": safe_error(exc)}


def check_redis() -> dict[str, Any]:
    started = time.perf_counter()
    try:
        from redis import Redis

        client = Redis.from_url(settings.REDIS_URL, socket_connect_timeout=1, socket_timeout=1)
        ok = bool(client.ping())
        return {"status": "ok" if ok else "down", "latency_ms": duration_ms(started)}
    except Exception as exc:
        return {"status": "down", "latency_ms": duration_ms(started), "error": safe_error(exc)}


def check_worker() -> dict[str, Any]:
    started = time.perf_counter()
    try:
        inspector = celery_app.control.inspect(timeout=1)
        ping = inspector.ping() or {}
        worker_count = len(ping)
        return {
            "status": "ok" if worker_count else "degraded",
            "latency_ms": duration_ms(started),
            "worker_count": worker_count,
        }
    except Exception as exc:
        return {"status": "degraded", "latency_ms": duration_ms(started), "worker_count": 0, "error": safe_error(exc)}


def provider_statuses() -> list[dict[str, Any]]:
    rows = {row.provider: row for row in ProviderHealth.objects.filter(provider__in=EXPECTED_PROVIDERS)}
    payload = []
    for provider in EXPECTED_PROVIDERS:
        row = rows.get(provider)
        if not row:
            payload.append({"provider": provider, "status": "unknown", "failure_count": 0, "circuit_open": False, "checked_at": None})
            continue
        circuit_open = bool(row.circuit_open_until and row.circuit_open_until > timezone.now())
        payload.append(
            {
                "provider": provider,
                "status": row.status,
                "failure_count": row.failure_count,
                "circuit_open": circuit_open,
                "circuit_open_until": row.circuit_open_until.isoformat() if row.circuit_open_until else None,
                "checked_at": row.checked_at.isoformat() if row.checked_at else None,
                "has_error": bool(row.last_error),
            }
        )
    return payload


def job_status_summary() -> dict[str, Any]:
    counts = {status: 0 for status, _ in JobRun.Status.choices}
    for item in JobRun.objects.values("status").order_by().annotate(count=Count("id")):
        counts[item["status"]] = item["count"]
    queue_counts: dict[str, int] = {}
    for item in JobRun.objects.filter(status=JobRun.Status.QUEUED).values("job_type").order_by("job_type").annotate(count=Count("id")):
        queue_counts[str(item["job_type"])] = item["count"]
    return {"counts": counts, "queued_by_type": queue_counts, "dead_letter_count": counts[JobRun.Status.DEAD_LETTER]}


def outbox_status_summary() -> dict[str, Any]:
    limit = max(1, settings.OUTBOX_STATUS_LIMIT)
    stale_after = max(1, settings.OUTBOX_BACKLOG_DEGRADED_AFTER_SECONDS)
    pending = OutboxEvent.objects.filter(published_at__isnull=True).order_by("created_at")
    unpublished_count = pending.count()
    sample = list(pending[:limit])
    last_error_count = sum(1 for event in sample if event.last_error)
    oldest = sample[0].created_at if sample else None
    oldest_age = int((timezone.now() - oldest).total_seconds()) if oldest else 0
    degraded = bool(last_error_count) or bool(oldest and oldest_age > stale_after)
    return {
        "status": "degraded" if degraded else "ok",
        "unpublished_count": unpublished_count,
        "last_error_count": last_error_count,
        "failed_count": last_error_count,
        "oldest_unpublished_age_seconds": oldest_age,
        "degraded_after_seconds": stale_after,
        "status_limit": limit,
    }


def overall_status(dependencies: dict[str, dict], providers: list[dict], jobs: dict, outbox: dict | None = None) -> str:
    if dependencies["database"]["status"] == "down" or dependencies["redis"]["status"] == "down":
        return "down"
    if dependencies["worker"]["status"] != "ok":
        return "degraded"
    if jobs.get("dead_letter_count", 0) > 0:
        return "degraded"
    if outbox and outbox.get("status") == "degraded":
        return "degraded"
    if any(item["status"] in {ProviderHealth.Status.DEGRADED, ProviderHealth.Status.DOWN} or item.get("circuit_open") for item in providers):
        return "degraded"
    return "ok"


def build_status(*, include_worker: bool = True) -> dict[str, Any]:
    dependencies = {"database": check_database(), "redis": check_redis()}
    dependencies["worker"] = check_worker() if include_worker else {"status": "unknown", "worker_count": 0}
    providers = provider_statuses()
    jobs = job_status_summary()
    outbox = outbox_status_summary()
    status = overall_status(dependencies, providers, jobs, outbox)
    checked_at = timezone.now().isoformat()
    return {
        "service": "meeting-ai-api",
        "status": status,
        "timestamp": checked_at,
        "checked_at": checked_at,
        "dependencies": dependencies,
        "providers": providers,
        "jobs": jobs,
        "outbox": outbox,
    }
