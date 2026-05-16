"""Shared JobRun state transitions."""
from __future__ import annotations

from typing import Any

from django.utils import timezone

from .models import JobRun
from .services import emit_event


def start_job(job: JobRun) -> JobRun:
    job.status = JobRun.Status.RUNNING
    job.started_at = job.started_at or timezone.now()
    job.attempts += 1
    job.save(update_fields=["status", "started_at", "attempts", "updated_at"])
    return job


def succeed_job(job: JobRun, *, output: dict[str, Any] | None = None) -> JobRun:
    job.status = JobRun.Status.SUCCEEDED
    job.output = output or {}
    job.finished_at = timezone.now()
    job.save(update_fields=["status", "output", "finished_at", "updated_at"])
    return job


def fail_job(job: JobRun, error: str, *, event_type: str | None = None) -> JobRun:
    job.status = JobRun.Status.FAILED if job.attempts < job.max_attempts else JobRun.Status.DEAD_LETTER
    job.last_error = error[:4000]
    job.finished_at = timezone.now()
    job.save(update_fields=["status", "last_error", "finished_at", "updated_at"])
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

