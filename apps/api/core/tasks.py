"""Celery tasks."""
from __future__ import annotations

from config.celery import app

from .artifacts import generate_artifact_content
from .jobs import fail_job, start_job, succeed_job
from .models import AudioChunk, GeneratedArtifact, JobRun
from .provider_health import assert_provider_available, record_provider_failure, record_provider_success
from .providers import FasterWhisperProvider, OllamaProvider, SearxngProvider
from .services import create_transcript_segment, emit_event


@app.task(name="core.health_probe")
def health_probe() -> str:
    return "ok"


@app.task(name="core.transcribe_audio_chunk")
def transcribe_audio_chunk(audio_chunk_id: str, job_id: str | None = None) -> dict:
    audio_chunk = AudioChunk.objects.select_related("workspace", "meeting").get(id=audio_chunk_id)
    job = JobRun.objects.filter(id=job_id).first() if job_id else None
    if job:
        job = start_job(job)
    try:
        assert_provider_available("faster-whisper")
        result = FasterWhisperProvider().transcribe_chunk(audio_chunk.storage_path)
        if not result.ok:
            raise RuntimeError(result.error or "faster-whisper transcription failed")
        text = str(result.data.get("text", "")).strip()
        if not text:
            raise RuntimeError("faster-whisper returned empty transcript")
        segment = create_transcript_segment(
            workspace=audio_chunk.workspace,
            meeting=audio_chunk.meeting,
            speaker="",
            text=text,
            source="audio_chunk",
            start_ms=audio_chunk.start_ms,
            end_ms=audio_chunk.end_ms,
            confidence=result.data.get("language_probability"),
        )
        audio_chunk.status = "transcribed"
        audio_chunk.last_error = ""
        audio_chunk.attempts += 1
        audio_chunk.save(update_fields=["status", "last_error", "attempts", "updated_at"])
        record_provider_success("faster-whisper")
        output = {
            "audio_chunk_id": str(audio_chunk.id),
            "transcript_segment_id": str(segment.id),
            "language": result.data.get("language"),
            "language_probability": result.data.get("language_probability"),
            "segments": result.data.get("segments", []),
        }
        if job:
            job = succeed_job(job, output=output)
        emit_event(
            workspace=audio_chunk.workspace,
            aggregate_type="audio_chunk",
            aggregate_id=str(audio_chunk.id),
            event_type="audio_chunk.transcribed",
            payload={**output, "meeting_id": str(audio_chunk.meeting_id), "job_id": str(job.id) if job else None},
        )
        return output
    except Exception as exc:
        error = str(exc)
        audio_chunk.status = "failed"
        audio_chunk.last_error = error[:4000]
        audio_chunk.attempts += 1
        audio_chunk.save(update_fields=["status", "last_error", "attempts", "updated_at"])
        record_provider_failure("faster-whisper", error)
        if job:
            job = fail_job(job, error)
        emit_event(
            workspace=audio_chunk.workspace,
            aggregate_type="audio_chunk",
            aggregate_id=str(audio_chunk.id),
            event_type="stt.failed",
            payload={
                "audio_chunk_id": str(audio_chunk.id),
                "meeting_id": str(audio_chunk.meeting_id),
                "job_id": str(job.id) if job else None,
                "status": job.status if job else "failed",
                "error": error,
            },
        )
        raise


@app.task(name="core.generate_with_ollama")
def generate_with_ollama(job_id: str) -> dict:
    job = JobRun.objects.select_related("workspace").get(id=job_id)
    job = start_job(job)
    try:
        assert_provider_available("ollama")
        prompt = str(job.input.get("prompt", "")).strip()
        result = OllamaProvider().generate(prompt)
        if not result.ok:
            raise RuntimeError(result.error or "ollama generation failed")
        output = {
            "job_id": str(job.id),
            "meeting_id": job.input.get("meeting_id"),
            "purpose": job.input.get("purpose", "generate"),
            **result.data,
        }
        record_provider_success("ollama")
        job = succeed_job(job, output=output)
        emit_event(
            workspace=job.workspace,
            aggregate_type="job",
            aggregate_id=str(job.id),
            event_type="llm.completed",
            payload=output,
        )
        return output
    except Exception as exc:
        error = str(exc)
        record_provider_failure("ollama", error)
        job = fail_job(job, error)
        emit_event(
            workspace=job.workspace,
            aggregate_type="job",
            aggregate_id=str(job.id),
            event_type="llm.failed",
            payload={
                "job_id": str(job.id),
                "meeting_id": job.input.get("meeting_id"),
                "status": job.status,
                "error": error,
            },
        )
        raise


@app.task(name="core.run_searxng_search")
def run_searxng_search(job_id: str) -> dict:
    job = JobRun.objects.select_related("workspace").get(id=job_id)
    job = start_job(job)
    try:
        assert_provider_available("searxng")
        query = str(job.input.get("query", "")).strip()
        max_results = int(job.input.get("max_results") or 5)
        result = SearxngProvider().search(query, max_results=max_results)
        if not result.ok:
            raise RuntimeError(result.error or "searxng search failed")
        output = {
            "job_id": str(job.id),
            "meeting_id": job.input.get("meeting_id"),
            **result.data,
        }
        record_provider_success("searxng")
        job = succeed_job(job, output=output)
        emit_event(
            workspace=job.workspace,
            aggregate_type="job",
            aggregate_id=str(job.id),
            event_type="research.completed",
            payload=output,
        )
        return output
    except Exception as exc:
        error = str(exc)
        record_provider_failure("searxng", error)
        job = fail_job(job, error)
        emit_event(
            workspace=job.workspace,
            aggregate_type="job",
            aggregate_id=str(job.id),
            event_type="research.failed",
            payload={
                "job_id": str(job.id),
                "meeting_id": job.input.get("meeting_id"),
                "status": job.status,
                "error": error,
            },
        )
        raise


@app.task(name="core.generate_artifact")
def generate_artifact(artifact_id: str, job_id: str | None = None) -> dict:
    artifact = GeneratedArtifact.objects.select_related("workspace", "meeting").get(id=artifact_id)
    job = JobRun.objects.filter(id=job_id).first() if job_id else None
    if job:
        job = start_job(job)
    try:
        content = generate_artifact_content(artifact)
        artifact.content_json = content
        artifact.status = "ready"
        artifact.save(update_fields=["content_json", "status", "updated_at"])
        if job:
            job = succeed_job(job, output={"artifact_id": artifact_id})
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
            job = fail_job(job, str(exc))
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
