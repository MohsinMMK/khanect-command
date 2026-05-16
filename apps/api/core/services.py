"""Small service layer for MVP workflows."""
from __future__ import annotations

import hashlib
import uuid
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from asgiref.sync import async_to_sync
from django.conf import settings
from django.core.files.storage import FileSystemStorage
from channels.layers import get_channel_layer
from django.db import transaction

from .models import AudioChunk, ContextChunk, GeneratedArtifact, JobRun, OutboxEvent, TranscriptSegment, UploadedContext


def serialize_event(event: OutboxEvent) -> dict[str, Any]:
    return {
        "type": "event",
        "id": str(event.id),
        "workspace": str(event.workspace_id) if event.workspace_id else None,
        "aggregate_type": event.aggregate_type,
        "aggregate_id": event.aggregate_id,
        "event_type": event.event_type,
        "payload": event.payload,
        "published_at": event.published_at.isoformat() if event.published_at else None,
        "created_at": event.created_at.isoformat() if event.created_at else None,
    }


def _meeting_id_for_event(event: OutboxEvent) -> str | None:
    if event.aggregate_type == "meeting":
        return event.aggregate_id
    meeting_id = event.payload.get("meeting_id")
    return str(meeting_id) if meeting_id else None


def publish_event_after_commit(event: OutboxEvent) -> None:
    """Phase 12 local realtime bridge.

    Durable delivery remains the OutboxEvent row. This helper only pushes a best-effort
    in-process Channels message after commit for local/dev dashboard responsiveness.
    """

    meeting_id = _meeting_id_for_event(event)
    if not meeting_id:
        return

    def publish() -> None:
        try:
            layer = get_channel_layer()
            if layer is None:
                return
            async_to_sync(layer.group_send)(
                f"meeting_{meeting_id}",
                {"type": "meeting.event", "payload": serialize_event(event)},
            )
            event.attempts += 1
            event.save(update_fields=["attempts", "updated_at"])
        except Exception as exc:
            OutboxEvent.objects.filter(id=event.id).update(last_error=str(exc)[:4000])

    transaction.on_commit(publish)


def emit_event(*, workspace, aggregate_type: str, aggregate_id: str, event_type: str, payload: dict) -> OutboxEvent:
    event = OutboxEvent.objects.create(
        workspace=workspace,
        aggregate_type=aggregate_type,
        aggregate_id=aggregate_id,
        event_type=event_type,
        payload=payload,
    )
    publish_event_after_commit(event)
    return event


@transaction.atomic
def create_transcript_segment(**data) -> TranscriptSegment:
    segment = TranscriptSegment.objects.create(**data)
    emit_event(
        workspace=segment.workspace,
        aggregate_type="meeting",
        aggregate_id=str(segment.meeting_id),
        event_type="transcript.segment.created",
        payload={
            "meeting_id": str(segment.meeting_id),
            "segment": {
                "id": str(segment.id),
                "workspace": str(segment.workspace_id),
                "meeting": str(segment.meeting_id),
                "speaker": segment.speaker,
                "text": segment.text,
                "source": segment.source,
                "start_ms": segment.start_ms,
                "end_ms": segment.end_ms,
                "confidence": segment.confidence,
                "revision": segment.revision,
                "created_at": segment.created_at.isoformat(),
            },
        },
    )
    return segment


def chunk_text(text: str, *, size: int = 1200, overlap: int = 120) -> Iterable[str]:
    clean = " ".join(text.split())
    start = 0
    while start < len(clean):
        end = min(start + size, len(clean))
        yield clean[start:end]
        if end == len(clean):
            break
        start = max(0, end - overlap)


@transaction.atomic
def ingest_context(upload: UploadedContext) -> int:
    ContextChunk.objects.filter(upload=upload).delete()
    count = 0
    for ordinal, text in enumerate(chunk_text(upload.content), start=1):
        ContextChunk.objects.create(workspace=upload.workspace, upload=upload, ordinal=ordinal, text=text)
        count += 1
    upload.status = "ready"
    upload.save(update_fields=["status", "updated_at"])
    emit_event(
        workspace=upload.workspace,
        aggregate_type="context_upload",
        aggregate_id=str(upload.id),
        event_type="context.ready",
        payload={"upload_id": str(upload.id), "chunks": count},
    )
    return count


def retrieve_context(workspace, query: str, *, limit: int = 5) -> list[dict]:
    terms = [term.lower() for term in query.split() if len(term) > 2]
    chunks = ContextChunk.objects.filter(workspace=workspace).order_by("created_at")[:200]
    scored = []
    for chunk in chunks:
        text_l = chunk.text.lower()
        score = sum(text_l.count(term) for term in terms)
        if score:
            scored.append((score, chunk))
    scored.sort(key=lambda item: item[0], reverse=True)
    return [{"id": str(chunk.id), "text": chunk.text, "score": score} for score, chunk in scored[:limit]]


def request_artifact(artifact: GeneratedArtifact) -> JobRun:
    job = JobRun.objects.create(
        workspace=artifact.workspace,
        job_type=f"artifact.{artifact.kind}",
        provider="local-template",
        input={"artifact_id": str(artifact.id), "meeting_id": str(artifact.meeting_id)},
    )
    artifact.status = "queued"
    artifact.save(update_fields=["status", "updated_at"])
    emit_event(
        workspace=artifact.workspace,
        aggregate_type="artifact",
        aggregate_id=str(artifact.id),
        event_type="artifact.queued",
        payload={"artifact_id": str(artifact.id), "job_id": str(job.id), "meeting_id": str(artifact.meeting_id), "kind": artifact.kind},
    )
    from .tasks import generate_artifact

    generate_artifact.delay(str(artifact.id), str(job.id))
    return job


def store_audio_file(*, workspace, meeting, file_obj, start_ms: int = 0, end_ms: int = 0) -> AudioChunk:
    extension = ""
    if "." in file_obj.name:
        extension = "." + file_obj.name.rsplit(".", 1)[1].lower()
    relative_path = f"audio_chunks/{workspace.id}/{meeting.id}/{uuid.uuid4()}{extension}"
    media_root = Path(settings.MEDIA_ROOT)
    storage = FileSystemStorage(location=media_root)
    saved_path = storage.save(relative_path, file_obj)
    absolute_path = str((media_root / saved_path).resolve())
    return AudioChunk.objects.create(
        workspace=workspace,
        meeting=meeting,
        storage_path=absolute_path,
        start_ms=start_ms,
        end_ms=end_ms,
        status="queued",
    )


def request_audio_transcription(audio_chunk: AudioChunk) -> JobRun:
    job = JobRun.objects.create(
        workspace=audio_chunk.workspace,
        job_type="stt.transcribe",
        provider="faster-whisper",
        input={"audio_chunk_id": str(audio_chunk.id), "meeting_id": str(audio_chunk.meeting_id)},
    )
    emit_event(
        workspace=audio_chunk.workspace,
        aggregate_type="audio_chunk",
        aggregate_id=str(audio_chunk.id),
        event_type="audio_chunk.queued",
        payload={
            "audio_chunk_id": str(audio_chunk.id),
            "job_id": str(job.id),
            "meeting_id": str(audio_chunk.meeting_id),
            "status": audio_chunk.status,
        },
    )
    from .tasks import transcribe_audio_chunk

    transcribe_audio_chunk.apply_async(args=[str(audio_chunk.id), str(job.id)], queue="stt")
    return job


def request_llm_generation(*, workspace, meeting, prompt: str, purpose: str = "generate") -> JobRun:
    job = JobRun.objects.create(
        workspace=workspace,
        job_type=f"llm.{purpose}",
        provider="ollama",
        input={"meeting_id": str(meeting.id), "prompt": prompt, "purpose": purpose},
    )
    emit_event(
        workspace=workspace,
        aggregate_type="job",
        aggregate_id=str(job.id),
        event_type="llm.queued",
        payload={"job_id": str(job.id), "meeting_id": str(meeting.id), "purpose": purpose},
    )
    from .tasks import generate_with_ollama

    generate_with_ollama.apply_async(args=[str(job.id)], queue="llm")
    return job


def request_research_search(*, workspace, meeting, query: str, max_results: int | None = None) -> JobRun:
    job = JobRun.objects.create(
        workspace=workspace,
        job_type="research.search",
        provider="searxng",
        input={"meeting_id": str(meeting.id), "query": query, "max_results": max_results or settings.SEARXNG_MAX_RESULTS},
    )
    emit_event(
        workspace=workspace,
        aggregate_type="job",
        aggregate_id=str(job.id),
        event_type="research.queued",
        payload={"job_id": str(job.id), "meeting_id": str(meeting.id), "query": query},
    )
    from .tasks import run_searxng_search

    run_searxng_search.apply_async(args=[str(job.id)], queue="research")
    return job


def stable_hash(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def mark_provider_failure(provider: str, error: str):
    from .provider_health import record_provider_failure

    return record_provider_failure(provider, error)
