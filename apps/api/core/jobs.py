"""Shared JobRun state transitions."""
from __future__ import annotations

import logging
from typing import Any

from django.utils import timezone

from .logging import emit_structured
from .models import JobRun
from .services import emit_event

job_logger = logging.getLogger("core.job")


def _job_fields(job: JobRun) -> dict[str, Any]:
    duration = None
    if job.started_at and job.finished_at:
        duration = max(0, int((job.finished_at - job.started_at).total_seconds() * 1000))
    return {
        "job_id": str(job.id),
        "workspace_id": str(job.workspace_id) if job.workspace_id else None,
        "meeting_id": str(job.input.get("meeting_id")) if isinstance(job.input, dict) and job.input.get("meeting_id") else None,
        "job_type": job.job_type,
        "provider": job.provider,
        "status": job.status,
        "attempts": job.attempts,
        "max_attempts": job.max_attempts,
        "duration_ms": duration,
        "dead_letter": job.status == JobRun.Status.DEAD_LETTER,
    }


def start_job(job: JobRun) -> JobRun:
    job.status = JobRun.Status.RUNNING
    job.started_at = job.started_at or timezone.now()
    job.attempts += 1
    job.save(update_fields=["status", "started_at", "attempts", "updated_at"])
    emit_structured(job_logger, logging.INFO, "job.started", **_job_fields(job))
    return job


def succeed_job(job: JobRun, *, output: dict[str, Any] | None = None) -> JobRun:
    job.status = JobRun.Status.SUCCEEDED
    job.output = output or {}
    job.finished_at = timezone.now()
    job.save(update_fields=["status", "output", "finished_at", "updated_at"])
    emit_structured(job_logger, logging.INFO, "job.succeeded", **_job_fields(job))
    return job


def fail_job(job: JobRun, error: str, *, event_type: str | None = None) -> JobRun:
    job.status = JobRun.Status.FAILED if job.attempts < job.max_attempts else JobRun.Status.DEAD_LETTER
    job.last_error = error[:4000]
    job.finished_at = timezone.now()
    job.save(update_fields=["status", "last_error", "finished_at", "updated_at"])
    emit_structured(job_logger, logging.ERROR if job.status == JobRun.Status.DEAD_LETTER else logging.WARNING, "job.failed", **_job_fields(job), error=job.last_error)
    if event_type and job.workspace_id:
        payload = {
            "job_id": str(job.id),
            "job_type": job.job_type,
            "provider": job.provider,
            "status": job.status,
            "error": job.last_error,
        }
        meeting_id = job.input.get("meeting_id")
        if meeting_id:
            payload["meeting_id"] = str(meeting_id)
        emit_event(
            workspace=job.workspace,
            aggregate_type="job",
            aggregate_id=str(job.id),
            event_type=event_type,
            payload=payload,
        )
    return job

