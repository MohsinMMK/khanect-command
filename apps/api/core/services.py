"""Small service layer for MVP workflows."""
from __future__ import annotations

import hashlib
from collections.abc import Iterable

from django.db import transaction
from django.utils import timezone

from .models import ContextChunk, GeneratedArtifact, JobRun, OutboxEvent, ProviderHealth, TranscriptSegment, UploadedContext


def emit_event(*, workspace, aggregate_type: str, aggregate_id: str, event_type: str, payload: dict) -> OutboxEvent:
    return OutboxEvent.objects.create(
        workspace=workspace,
        aggregate_type=aggregate_type,
        aggregate_id=aggregate_id,
        event_type=event_type,
        payload=payload,
    )


@transaction.atomic
def create_transcript_segment(**data) -> TranscriptSegment:
    segment = TranscriptSegment.objects.create(**data)
    emit_event(
        workspace=segment.workspace,
        aggregate_type="meeting",
        aggregate_id=str(segment.meeting_id),
        event_type="transcript.segment.created",
        payload={"segment_id": str(segment.id), "text": segment.text, "speaker": segment.speaker},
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
        payload={"artifact_id": str(artifact.id), "job_id": str(job.id), "kind": artifact.kind},
    )
    from .tasks import generate_artifact

    generate_artifact.delay(str(artifact.id), str(job.id))
    return job


def stable_hash(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def mark_provider_failure(provider: str, error: str) -> ProviderHealth:
    health, _ = ProviderHealth.objects.get_or_create(provider=provider)
    health.failure_count += 1
    health.status = ProviderHealth.Status.DEGRADED if health.failure_count < 3 else ProviderHealth.Status.DOWN
    health.last_error = error[:4000]
    health.checked_at = timezone.now()
    health.save()
    return health
