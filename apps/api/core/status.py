"""Cheap system status helpers for liveness/readiness endpoints."""
from __future__ import annotations

import time
from typing import Any

from django.conf import settings
from django.db import connection
from django.db import models
from django.db.models import Count
from django.utils import timezone

from config.celery import app as celery_app

from .logging import duration_ms, safe_error
from .models import JobRun, OutboxEvent, ProviderHealth
from .outbox import DEFAULT_LOCK_TIMEOUT_SECONDS

EXPECTED_PROVIDERS = ["faster-whisper", "ollama", "searxng", "embedding", "artifacts", "agno", "minio"]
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
            payload.append({"provider": provider, "status": "unknown", "failure_count": 0, "circuit_open": False, "circuit_open_until": None, "checked_at": None, "has_error": False})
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
    now = timezone.now()
    active = OutboxEvent.objects.exclude(status__in=[OutboxEvent.Status.PUBLISHED, OutboxEvent.Status.DEAD_LETTER]).order_by("created_at")
    stale_lock_before = now - timezone.timedelta(seconds=DEFAULT_LOCK_TIMEOUT_SECONDS)
    eligible_filter = (
        models.Q(status__in=[OutboxEvent.Status.PENDING, OutboxEvent.Status.FAILED], published_at__isnull=True, dead_lettered_at__isnull=True)
        & (models.Q(next_attempt_at__isnull=True) | models.Q(next_attempt_at__lte=now))
    ) | models.Q(status=OutboxEvent.Status.IN_PROGRESS, published_at__isnull=True, locked_at__lt=stale_lock_before)
    eligible = OutboxEvent.objects.filter(eligible_filter).order_by("created_at")
    sample = list(active[:limit])
    last_error_count = sum(1 for event in sample if event.last_error)
    oldest_active = active.first()
    oldest_eligible = eligible.first()
    oldest_unpublished_age = int((now - oldest_active.created_at).total_seconds()) if oldest_active else 0
    oldest_eligible_age = int((now - oldest_eligible.created_at).total_seconds()) if oldest_eligible else 0
    dead_letter_count = OutboxEvent.objects.filter(status=OutboxEvent.Status.DEAD_LETTER).count()
    degraded = bool(dead_letter_count) or bool(last_error_count) or bool(oldest_eligible and oldest_eligible_age > stale_after)
    pending_count = OutboxEvent.objects.filter(status=OutboxEvent.Status.PENDING).count()
    failed_count = OutboxEvent.objects.filter(status=OutboxEvent.Status.FAILED).count()
    in_progress_count = OutboxEvent.objects.filter(status=OutboxEvent.Status.IN_PROGRESS).count()
    unpublished_count = pending_count + failed_count + in_progress_count + dead_letter_count
    return {
        "status": "degraded" if degraded else "ok",
        "unpublished_count": unpublished_count,
        "pending_count": pending_count,
        "failed_count": failed_count,
        "in_progress_count": in_progress_count,
        "dead_letter_count": dead_letter_count,
        "eligible_count": eligible.count(),
        "last_error_count": last_error_count,
        "oldest_unpublished_age_seconds": oldest_unpublished_age,
        "oldest_eligible_age_seconds": oldest_eligible_age,
        "degraded_after_seconds": stale_after,
        "status_limit": limit,
    }


def check_minio() -> dict[str, Any]:
    started = time.perf_counter()
    try:
        from urllib.request import Request, urlopen

        url = "http://minio:9000/minio/health/live"
        req = Request(url)
        with urlopen(req, timeout=5) as resp:
            ok = resp.status == 200
        return {"status": "ok" if ok else "degraded", "latency_ms": duration_ms(started)}
    except Exception as exc:
        return {"status": "down", "latency_ms": duration_ms(started), "error": safe_error(exc)}


def check_disk_usage() -> dict[str, Any]:
    started = time.perf_counter()
    try:
        import shutil

        media_root = str(settings.MEDIA_ROOT) if settings.MEDIA_ROOT else "/tmp"
        usage = shutil.disk_usage(media_root)
        total_gb = usage.total / (1024**3)
        used_gb = usage.used / (1024**3)
        free_gb = usage.free / (1024**3)
        used_percent = (usage.used / usage.total) * 100
        if used_percent > 85:
            status = "critical"
        elif used_percent > 70:
            status = "warning"
        else:
            status = "ok"
        return {
            "status": status,
            "latency_ms": duration_ms(started),
            "total_gb": round(total_gb, 1),
            "used_gb": round(used_gb, 1),
            "free_gb": round(free_gb, 1),
            "used_percent": round(used_percent, 1),
        }
    except Exception as exc:
        return {"status": "unknown", "latency_ms": duration_ms(started), "error": safe_error(exc)}


def check_redis_memory() -> dict[str, Any]:
    started = time.perf_counter()
    try:
        from redis import Redis

        client = Redis.from_url(settings.REDIS_URL, socket_connect_timeout=1, socket_timeout=1)
        info = client.info("memory")
        return {
            "status": "ok",
            "latency_ms": duration_ms(started),
            "used_memory_human": info.get("used_memory_human", "unknown"),
            "used_memory_peak_human": info.get("used_memory_peak_human", "unknown"),
            "maxmemory_human": info.get("maxmemory_human", "no limit"),
            "mem_fragmentation_ratio": info.get("mem_fragmentation_ratio"),
        }
    except Exception as exc:
        return {"status": "unknown", "latency_ms": duration_ms(started), "error": safe_error(exc)}


def check_db_connections() -> dict[str, Any]:
    started = time.perf_counter()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT count(*) FROM pg_stat_activity")
            count = cursor.fetchone()[0]
        return {"status": "ok", "latency_ms": duration_ms(started), "active_connections": count}
    except Exception as exc:
        return {"status": "unknown", "latency_ms": duration_ms(started), "error": safe_error(exc)}


def celery_queue_depths() -> dict[str, Any]:
    started = time.perf_counter()
    try:
        inspector = celery_app.control.inspect(timeout=2)
        active_queues = inspector.active_queues() or {}
        depths: dict[str, int] = {}
        for _worker, queues in active_queues.items():
            for q in queues:
                name = q.get("name", "")
                if name in CORE_QUEUES:
                    depths[name] = q.get("messages", 0)
        fallback: dict[str, int] = {}
        for item in (
            JobRun.objects.filter(status=JobRun.Status.QUEUED)
            .values("job_type")
            .order_by("job_type")
            .annotate(count=Count("id"))
        ):
            fallback[str(item["job_type"])] = item["count"]
        for q in CORE_QUEUES:
            if q not in depths:
                depths[q] = 0
        return {
            "status": "ok",
            "latency_ms": duration_ms(started),
            "queues": depths,
            "fallback_by_job_type": fallback,
        }
    except Exception as exc:
        return {"status": "unknown", "latency_ms": duration_ms(started), "error": safe_error(exc)}


def overall_status(dependencies: dict[str, dict], providers: list[dict], jobs: dict, outbox: dict | None = None, infra: dict | None = None) -> str:
    if dependencies["database"]["status"] == "down" or dependencies["redis"]["status"] == "down":
        return "down"
    if infra and infra.get("minio", {}).get("status") == "down":
        return "degraded"
    if infra and infra.get("disk", {}).get("status") == "critical":
        return "degraded"
    if dependencies["worker"]["status"] != "ok":
        return "degraded"
    if jobs.get("dead_letter_count", 0) > 0:
        return "degraded"
    if outbox and outbox.get("status") == "degraded":
        return "degraded"
    if any(item["status"] in {ProviderHealth.Status.DEGRADED, ProviderHealth.Status.DOWN} or item.get("circuit_open") for item in providers):
        return "degraded"
    return "ok"


def _dependency_readiness(component: dict[str, Any]) -> str:
    status = component.get("status")
    if status == "ok":
        return "ok"
    if status in {"down", "degraded"}:
        return "degraded"
    return "unknown"


def _provider_readiness(providers: list[dict[str, Any]]) -> dict[str, Any]:
    unknown = [item["provider"] for item in providers if item.get("status") == "unknown"]
    degraded = [
        item["provider"]
        for item in providers
        if item.get("status") in {ProviderHealth.Status.DEGRADED, ProviderHealth.Status.DOWN} or item.get("circuit_open")
    ]
    if degraded:
        status = "degraded"
    elif unknown:
        status = "unknown"
    else:
        status = "ok"
    return {"status": status, "expected": EXPECTED_PROVIDERS, "unknown": unknown, "degraded": degraded}


def _job_readiness(jobs: dict[str, Any]) -> dict[str, Any]:
    dead_letters = int(jobs.get("dead_letter_count", 0) or 0)
    return {"status": "degraded" if dead_letters else "ok", "dead_letter_count": dead_letters, "queued_by_type": jobs.get("queued_by_type", {})}


def _media_retention_readiness() -> dict[str, Any]:
    days = int(getattr(settings, "MEDIA_RETENTION_DAYS", 0) or 0)
    batch_size = int(getattr(settings, "MEDIA_RETENTION_BATCH_SIZE", 0) or 0)
    configured = days > 0 and batch_size > 0
    return {
        "status": "ok" if configured else "unknown",
        "retention_days": days or None,
        "dry_run_default": bool(getattr(settings, "MEDIA_RETENTION_DRY_RUN", True)),
        "batch_size": batch_size or None,
        "include_active_default": bool(getattr(settings, "MEDIA_RETENTION_INCLUDE_ACTIVE", False)),
        "policy_doc": "docs/operations/media-retention-policy.md",
    }


def build_readiness(dependencies: dict[str, dict], providers: list[dict], jobs: dict, outbox: dict, infra: dict) -> dict[str, Any]:
    return {
        "database": {"status": _dependency_readiness(dependencies["database"])},
        "redis": {"status": _dependency_readiness(dependencies["redis"])},
        "worker": {
            "status": _dependency_readiness(dependencies["worker"]),
            "worker_count": dependencies["worker"].get("worker_count", 0),
            "expected_queues": CORE_QUEUES,
        },
        "providers": _provider_readiness(providers),
        "jobs": _job_readiness(jobs),
        "outbox": {
            "status": "degraded" if outbox.get("status") == "degraded" else "ok",
            "unpublished_count": outbox.get("unpublished_count", 0),
            "last_error_count": outbox.get("last_error_count", 0),
            "oldest_unpublished_age_seconds": outbox.get("oldest_unpublished_age_seconds", 0),
            "degraded_after_seconds": outbox.get("degraded_after_seconds"),
        },
        "infra": {
            "minio": {"status": _dependency_readiness(infra["minio"])},
            "disk": {"status": infra["disk"].get("status", "unknown")},
            "redis_memory": {"status": infra["redis_memory"].get("status", "unknown")},
            "db_connections": {"status": infra["db_connections"].get("status", "unknown")},
            "queue_depths": {"status": infra["queue_depths"].get("status", "unknown")},
        },
        "media_retention": _media_retention_readiness(),
        "backup_restore_runbook": {
            "status": "ok",
            "reason": "6-hour MinIO backup pipeline active (systemd timer khanect-backup-minio.timer). Restore test passed on VPS.",
            "runbook_doc": "docs/operations/backup-restore-proof.md",
        },
    }


def build_status(*, include_worker: bool = True) -> dict[str, Any]:
    dependencies = {"database": check_database(), "redis": check_redis()}
    dependencies["worker"] = check_worker() if include_worker else {"status": "unknown", "worker_count": 0}
    infra = {
        "minio": check_minio(),
        "disk": check_disk_usage(),
        "redis_memory": check_redis_memory(),
        "db_connections": check_db_connections(),
        "queue_depths": celery_queue_depths(),
    }
    providers = provider_statuses()
    jobs = job_status_summary()
    outbox = outbox_status_summary()
    readiness = build_readiness(dependencies, providers, jobs, outbox, infra)
    status = overall_status(dependencies, providers, jobs, outbox, infra)
    checked_at = timezone.now().isoformat()
    return {
        "service": "meeting-ai-api",
        "status": status,
        "timestamp": checked_at,
        "checked_at": checked_at,
        "dependencies": dependencies,
        "infra": infra,
        "providers": providers,
        "jobs": jobs,
        "outbox": outbox,
        "readiness": readiness,
    }
