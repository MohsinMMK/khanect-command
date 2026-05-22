"""Shared JobRun state transitions."""
from __future__ import annotations

from dataclasses import dataclass
import logging
from typing import Any, Literal

from django.db import transaction
from django.utils import timezone

from .logging import emit_structured
from .models import JobRun
from .services import emit_event

job_logger = logging.getLogger("core.job")

TERMINAL_STATUSES = {JobRun.Status.SUCCEEDED, JobRun.Status.DEAD_LETTER}
ACTIVE_STATUSES = {JobRun.Status.QUEUED, JobRun.Status.FAILED, JobRun.Status.RUNNING}
STALE_RUNNING_SECONDS = {
    "stt": 180,
    "llm": 90,
    "command": 90,
    "summary": 90,
    "agentic": 90,
    "research": 360,
    "artifacts": 180,
    "default": 300,
}

JobStartReason = Literal["started", "terminal", "running", "missing"]
JobTransitionReason = Literal["succeeded", "failed", "dead_letter", "terminal", "not_running", "attempt_mismatch", "missing"]


@dataclass(frozen=True)
class JobStartResult:
    job: JobRun | None
    started: bool
    reason: JobStartReason
    attempt_number: int | None = None


@dataclass(frozen=True)
class JobTransitionResult:
    job: JobRun | None
    transitioned: bool
    reason: JobTransitionReason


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


def _stale_after_seconds(category: str | None) -> int:
    return STALE_RUNNING_SECONDS.get(category or "default", STALE_RUNNING_SECONDS["default"])


def _is_stale_running(job: JobRun, *, category: str | None, now) -> bool:
    if job.status != JobRun.Status.RUNNING or not job.started_at:
        return False
    return job.started_at <= now - timezone.timedelta(seconds=_stale_after_seconds(category))


def start_job(job: JobRun | str, *, category: str | None = None) -> JobStartResult:
    job_id = getattr(job, "id", job)
    now = timezone.now()
    with transaction.atomic():
        locked = JobRun.objects.select_for_update().filter(id=job_id).first()
        if locked is None:
            return JobStartResult(job=None, started=False, reason="missing")
        if locked.status in TERMINAL_STATUSES:
            emit_structured(job_logger, logging.INFO, "job.start.skipped", reason="terminal", **_job_fields(locked))
            return JobStartResult(job=locked, started=False, reason="terminal", attempt_number=locked.attempts)
        if locked.status == JobRun.Status.RUNNING and not _is_stale_running(locked, category=category, now=now):
            emit_structured(job_logger, logging.INFO, "job.start.skipped", reason="running", **_job_fields(locked))
            return JobStartResult(job=locked, started=False, reason="running", attempt_number=locked.attempts)
        if locked.status == JobRun.Status.RUNNING and locked.attempts >= locked.max_attempts:
            locked.status = JobRun.Status.DEAD_LETTER
            locked.finished_at = now
            locked.last_error = locked.last_error or "job exceeded max attempts while running"
            locked.save(update_fields=["status", "finished_at", "last_error", "updated_at"])
            emit_structured(job_logger, logging.ERROR, "job.dead_letter", reason="stale_running_exhausted", **_job_fields(locked), error=locked.last_error)
            return JobStartResult(job=locked, started=False, reason="terminal", attempt_number=locked.attempts)
        locked.status = JobRun.Status.RUNNING
        locked.started_at = now
        locked.finished_at = None
        locked.attempts += 1
        locked.save(update_fields=["status", "started_at", "finished_at", "attempts", "updated_at"])
        emit_structured(job_logger, logging.INFO, "job.started", **_job_fields(locked))
        return JobStartResult(job=locked, started=True, reason="started", attempt_number=locked.attempts)


def _transition_noop(job: JobRun, reason: JobTransitionReason) -> JobTransitionResult:
    emit_structured(job_logger, logging.INFO, "job.transition.skipped", reason=reason, **_job_fields(job))
    return JobTransitionResult(job=job, transitioned=False, reason=reason)


def succeed_job(job: JobRun | str, *, expected_attempt: int | None = None, output: dict[str, Any] | None = None) -> JobTransitionResult:
    job_id = getattr(job, "id", job)
    now = timezone.now()
    with transaction.atomic():
        locked = JobRun.objects.select_for_update().filter(id=job_id).first()
        if locked is None:
            return JobTransitionResult(job=None, transitioned=False, reason="missing")
        if locked.status in TERMINAL_STATUSES:
            return _transition_noop(locked, "terminal")
        if locked.status != JobRun.Status.RUNNING:
            return _transition_noop(locked, "not_running")
        if expected_attempt is not None and locked.attempts != expected_attempt:
            return _transition_noop(locked, "attempt_mismatch")
        locked.status = JobRun.Status.SUCCEEDED
        locked.output = output or {}
        locked.finished_at = now
        locked.save(update_fields=["status", "output", "finished_at", "updated_at"])
    emit_structured(job_logger, logging.INFO, "job.succeeded", **_job_fields(locked))
    return JobTransitionResult(job=locked, transitioned=True, reason="succeeded")


def fail_job(job: JobRun | str, error: str, *, expected_attempt: int | None = None, event_type: str | None = None, terminal: bool = False) -> JobTransitionResult:
    job_id = getattr(job, "id", job)
    now = timezone.now()
    with transaction.atomic():
        locked = JobRun.objects.select_for_update().filter(id=job_id).first()
        if locked is None:
            return JobTransitionResult(job=None, transitioned=False, reason="missing")
        if locked.status in TERMINAL_STATUSES:
            return _transition_noop(locked, "terminal")
        if locked.status != JobRun.Status.RUNNING:
            return _transition_noop(locked, "not_running")
        if expected_attempt is not None and locked.attempts != expected_attempt:
            return _transition_noop(locked, "attempt_mismatch")
        locked.status = JobRun.Status.DEAD_LETTER if terminal or locked.attempts >= locked.max_attempts else JobRun.Status.FAILED
        locked.last_error = error[:4000]
        locked.finished_at = now
        locked.save(update_fields=["status", "last_error", "finished_at", "updated_at"])
        transitioned = locked.status
    emit_structured(job_logger, logging.ERROR if locked.status == JobRun.Status.DEAD_LETTER else logging.WARNING, "job.failed", **_job_fields(locked), error=locked.last_error)
    if event_type and locked.workspace_id:
        payload = {
            "job_id": str(locked.id),
            "job_type": locked.job_type,
            "provider": locked.provider,
            "status": locked.status,
            "error": locked.last_error,
        }
        meeting_id = locked.input.get("meeting_id")
        if meeting_id:
            payload["meeting_id"] = str(meeting_id)
        emit_event(
            workspace=locked.workspace,
            aggregate_type="job",
            aggregate_id=str(locked.id),
            event_type=event_type,
            payload=payload,
        )
    return JobTransitionResult(job=locked, transitioned=True, reason="dead_letter" if transitioned == JobRun.Status.DEAD_LETTER else "failed")


def dead_letter_job(job: JobRun | str, error: str, *, expected_attempt: int | None = None, event_type: str | None = None) -> JobTransitionResult:
    return fail_job(job, error, expected_attempt=expected_attempt, event_type=event_type, terminal=True)
