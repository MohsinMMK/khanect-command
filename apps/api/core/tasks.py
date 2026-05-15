"""Celery tasks."""
from __future__ import annotations

from django.utils import timezone

from config.celery import app

from .artifacts import generate_artifact_content
from .models import GeneratedArtifact, JobRun
from .services import emit_event


@app.task(name="core.health_probe")
def health_probe() -> str:
    return "ok"


@app.task(name="core.generate_artifact")
def generate_artifact(artifact_id: str, job_id: str | None = None) -> dict:
    artifact = GeneratedArtifact.objects.select_related("workspace", "meeting").get(id=artifact_id)
    job = JobRun.objects.filter(id=job_id).first() if job_id else None
    if job:
        job.status = JobRun.Status.RUNNING
        job.started_at = timezone.now()
        job.attempts += 1
        job.save(update_fields=["status", "started_at", "attempts", "updated_at"])
    try:
        content = generate_artifact_content(artifact)
        artifact.content_json = content
        artifact.status = "ready"
        artifact.save(update_fields=["content_json", "status", "updated_at"])
        if job:
            job.status = JobRun.Status.SUCCEEDED
            job.output = {"artifact_id": artifact_id}
            job.finished_at = timezone.now()
            job.save(update_fields=["status", "output", "finished_at", "updated_at"])
        emit_event(
            workspace=artifact.workspace,
            aggregate_type="artifact",
            aggregate_id=str(artifact.id),
            event_type="artifact.ready",
            payload={"artifact_id": str(artifact.id), "meeting_id": str(artifact.meeting_id), "kind": artifact.kind, "job_id": str(job.id) if job else None},
        )
        return content
    except Exception as exc:
        artifact.status = "failed"
        artifact.error_message = str(exc)
        artifact.save(update_fields=["status", "error_message", "updated_at"])
        if job:
            job.status = JobRun.Status.FAILED if job.attempts < job.max_attempts else JobRun.Status.DEAD_LETTER
            job.last_error = str(exc)
            job.finished_at = timezone.now()
            job.save(update_fields=["status", "last_error", "finished_at", "updated_at"])
        emit_event(
            workspace=artifact.workspace,
            aggregate_type="artifact",
            aggregate_id=str(artifact.id),
            event_type="artifact.failed",
            payload={
                "artifact_id": str(artifact.id),
                "meeting_id": str(artifact.meeting_id),
                "kind": artifact.kind,
                "job_id": str(job.id) if job else None,
                "status": job.status if job else "failed",
                "error": str(exc),
            },
        )
        raise
