"""Small service layer for MVP workflows."""
from __future__ import annotations

import hashlib
import uuid
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from pgvector.django import CosineDistance

from .knowledge import build_pre_meeting_brief, embed_query, embed_texts, fallback_embedding
from .agentic import AGENTIC_WORKFLOW_TYPES
from .models import ActionItem, ApprovalRequest, AudioChunk, ContextChunk, GeneratedArtifact, JobRun, MeetingCommand, MeetingDecision, MeetingSummary, MemoryProposal, OutboxEvent, ResearchTask, ToolCall, TranscriptSegment, UploadedContext, WorkflowRun, Workspace
from .outbox import dispatch_event, meeting_id_for_event
from .provider_health import ProviderCircuitOpen, assert_provider_available, record_provider_failure, record_provider_success, safe_provider_error


def publish_event_after_commit(event: OutboxEvent) -> None:
    """Best-effort immediate realtime bridge; durable dispatcher retries missed rows."""

    if not meeting_id_for_event(event):
        return

    def publish() -> None:
        dispatch_event(event)

    transaction.on_commit(publish)


def emit_event(*, workspace, aggregate_type: str, aggregate_id: str, event_type: str, payload: dict) -> OutboxEvent:
    meeting_id = None
    if aggregate_type == "meeting":
        meeting_id = aggregate_id
    elif payload.get("meeting_id"):
        meeting_id = payload.get("meeting_id")
    event = OutboxEvent.objects.create(
        workspace=workspace,
        meeting_id=meeting_id,
        aggregate_type=aggregate_type,
        aggregate_id=aggregate_id,
        event_type=event_type,
        payload=payload,
    )
    publish_event_after_commit(event)
    return event


def accessible_workspaces(user):
    if not user.is_authenticated:
        return Workspace.objects.none()
    return Workspace.objects.filter(Q(owner=user) | Q(memberships__user=user)).distinct().order_by("name")


def workspace_role(user, workspace) -> str:
    if not user.is_authenticated or workspace is None:
        return ""
    if workspace.owner_id == user.id:
        return "owner"
    membership = workspace.memberships.filter(user=user).first()
    return membership.role if membership else ""


def user_can_manage_workspace(user, workspace) -> bool:
    return workspace_role(user, workspace) in {"owner", "admin"}


def serialize_command_payload(command: MeetingCommand) -> dict[str, Any]:
    return {
        "id": str(command.id),
        "workspace": str(command.workspace_id),
        "meeting": str(command.meeting_id),
        "job": str(command.job_id) if command.job_id else None,
        "transcript_segment": str(command.transcript_segment_id) if command.transcript_segment_id else None,
        "source": command.source,
        "command_text": command.command_text,
        "command_type": command.command_type,
        "status": command.status,
        "result": command.result,
        "result_text": command.result_text,
        "error_message": command.error_message,
        "metadata": command.metadata,
        "created_at": command.created_at.isoformat(),
        "updated_at": command.updated_at.isoformat(),
    }


@transaction.atomic
def request_meeting_command(*, workspace, meeting, command_text: str, transcript_segment: TranscriptSegment | None = None, source: str = "manual") -> MeetingCommand:
    job = JobRun.objects.create(
        workspace=workspace,
        job_type="command.process",
        provider="local-command-router",
        input={"meeting_id": str(meeting.id), "command_text": command_text, "transcript_segment_id": str(transcript_segment.id) if transcript_segment else None},
    )
    command = MeetingCommand.objects.create(
        workspace=workspace,
        meeting=meeting,
        job=job,
        transcript_segment=transcript_segment,
        source=source,
        command_text=command_text,
        status=MeetingCommand.Status.QUEUED,
    )
    job.input["command_id"] = str(command.id)
    job.save(update_fields=["input", "updated_at"])
    emit_event(
        workspace=workspace,
        aggregate_type="meeting_command",
        aggregate_id=str(command.id),
        event_type="meeting.command.queued",
        payload={"meeting_id": str(meeting.id), "command_id": str(command.id), "job_id": str(job.id), "command": serialize_command_payload(command)},
    )

    def enqueue() -> None:
        from .tasks import process_meeting_command

        process_meeting_command.apply_async(args=[str(command.id), str(job.id)], queue=settings.CELERY_QUEUE_LLM)

    transaction.on_commit(enqueue)
    return command


def serialize_summary_payload(summary: MeetingSummary) -> dict[str, Any]:
    return {
        "id": str(summary.id),
        "workspace": str(summary.workspace_id),
        "meeting": str(summary.meeting_id),
        "job": str(summary.job_id) if summary.job_id else None,
        "status": summary.status,
        "source": summary.source,
        "revision": summary.revision,
        "summary_text": summary.summary_text,
        "key_points": summary.key_points,
        "open_questions": summary.open_questions,
        "context_refs": summary.context_refs,
        "transcript_segment_count": summary.transcript_segment_count,
        "from_segment": str(summary.from_segment_id) if summary.from_segment_id else None,
        "to_segment": str(summary.to_segment_id) if summary.to_segment_id else None,
        "model_name": summary.model_name,
        "error_message": summary.error_message,
        "metadata": summary.metadata,
        "created_at": summary.created_at.isoformat(),
        "updated_at": summary.updated_at.isoformat(),
    }


def serialize_workflow_run_payload(workflow: WorkflowRun) -> dict[str, Any]:
    return {
        "id": str(workflow.id),
        "workspace": str(workflow.workspace_id) if workflow.workspace_id else None,
        "meeting": str(workflow.meeting_id) if workflow.meeting_id else None,
        "job": str(workflow.job_id) if workflow.job_id else None,
        "workflow_type": workflow.workflow_type,
        "status": workflow.status,
        "metadata": workflow.metadata,
        "created_at": workflow.created_at.isoformat(),
        "updated_at": workflow.updated_at.isoformat(),
    }


def serialize_tool_call_payload(tool_call: ToolCall) -> dict[str, Any]:
    return {
        "id": str(tool_call.id),
        "workspace": str(tool_call.workspace_id) if tool_call.workspace_id else None,
        "meeting": str(tool_call.meeting_id) if tool_call.meeting_id else None,
        "workflow": str(tool_call.workflow_id) if tool_call.workflow_id else None,
        "job": str(tool_call.job_id) if tool_call.job_id else None,
        "tool_name": tool_call.tool_name,
        "status": tool_call.status,
        "input": tool_call.input,
        "output": tool_call.output,
        "error_message": tool_call.error_message,
        "created_at": tool_call.created_at.isoformat(),
        "updated_at": tool_call.updated_at.isoformat(),
    }


def serialize_approval_payload(approval: ApprovalRequest) -> dict[str, Any]:
    return {
        "id": str(approval.id),
        "workspace": str(approval.workspace_id),
        "meeting": str(approval.meeting_id),
        "workflow": str(approval.workflow_id),
        "job": str(approval.job_id) if approval.job_id else None,
        "action_type": approval.action_type,
        "title": approval.title,
        "status": approval.status,
        "payload": approval.payload,
        "decision_reason": approval.decision_reason,
        "resolved_by": approval.resolved_by_id,
        "resolved_at": approval.resolved_at.isoformat() if approval.resolved_at else None,
        "created_at": approval.created_at.isoformat(),
        "updated_at": approval.updated_at.isoformat(),
    }


def serialize_memory_proposal_payload(proposal: MemoryProposal) -> dict[str, Any]:
    return {
        "id": str(proposal.id),
        "workspace": str(proposal.workspace_id),
        "meeting": str(proposal.meeting_id),
        "workflow": str(proposal.workflow_id),
        "approval": str(proposal.approval_id) if proposal.approval_id else None,
        "fact": proposal.fact,
        "source": proposal.source,
        "scope": proposal.scope,
        "sensitivity": proposal.sensitivity,
        "confidence": proposal.confidence,
        "status": proposal.status,
        "expires_at": proposal.expires_at.isoformat() if proposal.expires_at else None,
        "approved_at": proposal.approved_at.isoformat() if proposal.approved_at else None,
        "metadata": proposal.metadata,
        "created_at": proposal.created_at.isoformat(),
        "updated_at": proposal.updated_at.isoformat(),
    }


@transaction.atomic
def request_agentic_workflow(*, workspace, meeting, workflow_type: str, prompt: str, options: dict[str, Any] | None = None) -> WorkflowRun:
    if workflow_type not in AGENTIC_WORKFLOW_TYPES:
        raise ValueError("Unsupported agentic workflow type.")
    options = options or {}
    job = JobRun.objects.create(
        workspace=workspace,
        job_type=f"agentic.{workflow_type}",
        provider="agno",
        input={"meeting_id": str(meeting.id), "workflow_type": workflow_type, "prompt": prompt, "options": options},
    )
    workflow = WorkflowRun.objects.create(
        workspace=workspace,
        meeting=meeting,
        job=job,
        workflow_type=workflow_type,
        status="queued",
        metadata={
            "prompt": prompt,
            "options": options,
            "agent_activity": [],
            "simulation_outputs": [],
            "runtime": "pending",
            "approval_policy": "approve_to_act",
        },
    )
    job.input["workflow_run_id"] = str(workflow.id)
    job.save(update_fields=["input", "updated_at"])
    emit_event(
        workspace=workspace,
        aggregate_type="workflow_run",
        aggregate_id=str(workflow.id),
        event_type="workflow.run.queued",
        payload={"meeting_id": str(meeting.id), "workflow_run_id": str(workflow.id), "job_id": str(job.id), "workflow": serialize_workflow_run_payload(workflow)},
    )

    def enqueue() -> None:
        from .tasks import run_agentic_workflow

        run_agentic_workflow.apply_async(args=[str(workflow.id)], queue=settings.CELERY_QUEUE_LLM)

    transaction.on_commit(enqueue)
    return workflow


@transaction.atomic
def request_summary_update(*, workspace, meeting, trigger: str, transcript_segment: TranscriptSegment | None = None, source: str = MeetingSummary.Source.AUTO) -> MeetingSummary:
    meeting.__class__.objects.select_for_update().get(id=meeting.id)
    pending = MeetingSummary.objects.filter(
        workspace=workspace,
        meeting=meeting,
        status__in=[MeetingSummary.Status.QUEUED, MeetingSummary.Status.RUNNING],
    ).order_by("-created_at").first()
    if pending:
        return pending
    latest = MeetingSummary.objects.filter(workspace=workspace, meeting=meeting).order_by("-revision", "-created_at").first()
    revision = (latest.revision + 1) if latest else 1
    segment_count = TranscriptSegment.objects.filter(workspace=workspace, meeting=meeting).count()
    first_segment = TranscriptSegment.objects.filter(workspace=workspace, meeting=meeting).order_by("start_ms", "created_at").first()
    last_segment = TranscriptSegment.objects.filter(workspace=workspace, meeting=meeting).order_by("-start_ms", "-created_at").first()
    job = JobRun.objects.create(
        workspace=workspace,
        job_type="llm.summary_update",
        provider=workspace.ai_provider,
        input={
            "meeting_id": str(meeting.id),
            "trigger": trigger,
            "transcript_segment_id": str(transcript_segment.id) if transcript_segment else None,
        },
    )
    summary = MeetingSummary.objects.create(
        workspace=workspace,
        meeting=meeting,
        job=job,
        status=MeetingSummary.Status.QUEUED,
        source=source,
        revision=revision,
        transcript_segment_count=segment_count,
        from_segment=first_segment,
        to_segment=last_segment,
    )
    job.input["summary_id"] = str(summary.id)
    job.save(update_fields=["input", "updated_at"])
    emit_event(
        workspace=workspace,
        aggregate_type="meeting_summary",
        aggregate_id=str(summary.id),
        event_type="meeting.summary.queued",
        payload={"meeting_id": str(meeting.id), "summary_id": str(summary.id), "job_id": str(job.id), "summary": serialize_summary_payload(summary)},
    )

    def enqueue() -> None:
        from .tasks import update_meeting_summary

        update_meeting_summary.apply_async(args=[str(summary.id), str(job.id)], queue=settings.CELERY_QUEUE_LLM)

    transaction.on_commit(enqueue)
    return summary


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
    index_memory_source(
        segment.workspace,
        source_type=ContextChunk.SourceType.TRANSCRIPT_SEGMENT,
        source_id=segment.id,
        meeting=segment.meeting,
        title=segment.speaker or "Transcript segment",
        text=segment.text,
    )
    count = TranscriptSegment.objects.filter(workspace=segment.workspace, meeting=segment.meeting).count()
    if count % settings.SUMMARY_TRIGGER_SEGMENT_COUNT == 0:
        request_summary_update(workspace=segment.workspace, meeting=segment.meeting, trigger="transcript_threshold", transcript_segment=segment)
    from .commands import is_transcript_canvas_command

    if is_transcript_canvas_command(segment.text) and not MeetingCommand.objects.filter(workspace=segment.workspace, meeting=segment.meeting, transcript_segment=segment, source="transcript").exists():
        request_meeting_command(workspace=segment.workspace, meeting=segment.meeting, command_text=segment.text, transcript_segment=segment, source="transcript")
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


def _embed_chunks(chunks: list[str]) -> tuple[list[list[float]], str]:
    if not chunks:
        return [], "empty"
    if settings.EMBEDDINGS_ENABLED:
        try:
            assert_provider_available("embedding")
            embeddings = embed_texts(chunks)
            record_provider_success("embedding")
            return embeddings, "embedding_ok"
        except ProviderCircuitOpen:
            return [fallback_embedding(text) for text in chunks], "embedding_circuit_open"
        except Exception as exc:
            error = safe_provider_error(exc)
            record_provider_failure("embedding", error)
            return [fallback_embedding(text) for text in chunks], f"embedding_fallback:{error[:120]}"
    return [fallback_embedding(text) for text in chunks], "embedding_disabled"


def _build_chunk_title(*, source_type: str, title: str = "", meeting_title: str = "") -> str:
    if title.strip():
        return title.strip()[:220]
    if source_type == ContextChunk.SourceType.TRANSCRIPT_SEGMENT:
        return "Transcript segment"
    if source_type == ContextChunk.SourceType.DECISION:
        return "Decision"
    if source_type == ContextChunk.SourceType.ACTION_ITEM:
        return "Action item"
    return meeting_title.strip()[:220] or "Uploaded context"


def index_memory_source(
    workspace,
    *,
    source_type: str,
    source_id,
    meeting=None,
    upload: UploadedContext | None = None,
    title: str = "",
    text: str,
) -> int:
    chunks = list(chunk_text(text))
    embeddings, _provider_status = _embed_chunks(chunks)
    created = 0
    for ordinal, chunk_text_value in enumerate(chunks, start=1):
        embedding = embeddings[ordinal - 1] if ordinal - 1 < len(embeddings) else fallback_embedding(chunk_text_value)
        ContextChunk.objects.create(
            workspace=workspace,
            meeting=meeting,
            upload=upload,
            source_type=source_type,
            source_id=source_id,
            ordinal=ordinal,
            text=chunk_text_value,
            embedding=embedding,
        )
        created += 1
    return created


def build_memory_explain(*, query: str, matched_fields: list[str], reason: str, provider_status: str, method: str) -> dict[str, Any]:
    return {
        "query_tokens": [term.lower() for term in query.split() if term.strip()],
        "matched_fields": matched_fields,
        "reason": reason,
        "provider_status": provider_status,
        "method": method,
    }


@transaction.atomic
def ingest_context(upload: UploadedContext) -> int:
    ContextChunk.objects.filter(upload=upload).delete()
    chunks = list(chunk_text(upload.content))
    embeddings, provider_status = _embed_chunks(chunks)
    if provider_status == "embedding_ok":
        upload.brief_status = "ready"
        upload.pre_meeting_brief = build_pre_meeting_brief(title=upload.name, chunks=chunks)
    elif provider_status == "embedding_circuit_open":
        upload.brief_status = "degraded"
        upload.pre_meeting_brief = f"{upload.name}: embedding provider temporarily unavailable; keyword and local fallback retrieval remain available."
    elif provider_status.startswith("embedding_fallback:"):
        upload.brief_status = "degraded"
        upload.pre_meeting_brief = f"{upload.name}: embedding provider unavailable; keyword and local fallback retrieval remain available. Error: {provider_status.split(':', 1)[1][:240]}"
    else:
        upload.brief_status = "ready"
        upload.pre_meeting_brief = build_pre_meeting_brief(title=upload.name, chunks=chunks)
    count = 0
    for ordinal, chunk_text_value in enumerate(chunks, start=1):
        embedding = embeddings[ordinal - 1] if ordinal - 1 < len(embeddings) else fallback_embedding(chunk_text_value)
        ContextChunk.objects.create(
            workspace=upload.workspace,
            meeting=None,
            upload=upload,
            source_type=ContextChunk.SourceType.UPLOADED_CONTEXT,
            source_id=upload.id,
            ordinal=ordinal,
            text=chunk_text_value,
            embedding=embedding,
        )
        count += 1
    upload.status = "ready"
    upload.save(update_fields=["status", "brief_status", "pre_meeting_brief", "updated_at"])
    emit_event(
        workspace=upload.workspace,
        aggregate_type="context_upload",
        aggregate_id=str(upload.id),
        event_type="context.ready",
        payload={"upload_id": str(upload.id), "chunks": count},
    )
    return count


def _filtered_context_chunks(workspace, *, meeting_id: str | None = None, source_types: list[str] | None = None):
    qs = ContextChunk.objects.filter(workspace=workspace).select_related("meeting", "upload")
    if meeting_id:
        qs = qs.filter(meeting_id=meeting_id)
    if source_types:
        qs = qs.filter(source_type__in=source_types)
    return qs


def _hydrate_context_metadata(chunks: list[ContextChunk]) -> dict[str, dict[str, dict[str, Any]]]:
    transcript_ids = [chunk.source_id for chunk in chunks if chunk.source_type == ContextChunk.SourceType.TRANSCRIPT_SEGMENT and chunk.source_id]
    decision_ids = [chunk.source_id for chunk in chunks if chunk.source_type == ContextChunk.SourceType.DECISION and chunk.source_id]
    action_ids = [chunk.source_id for chunk in chunks if chunk.source_type == ContextChunk.SourceType.ACTION_ITEM and chunk.source_id]
    transcripts = {
        item.id: item
        for item in TranscriptSegment.objects.filter(id__in=transcript_ids).only("id", "speaker", "created_at")
    }
    decisions = {
        item.id: item
        for item in MeetingDecision.objects.filter(id__in=decision_ids).only("id", "title", "status", "decided_by", "created_at")
    }
    actions = {
        item.id: item
        for item in ActionItem.objects.filter(id__in=action_ids).only("id", "title", "status", "owner_label", "completed_at", "created_at", "metadata")
    }
    return {"transcripts": transcripts, "decisions": decisions, "actions": actions}


def _serialize_context_result(chunk: ContextChunk, *, query: str, method: str, score: float, provider_status: str, distance: float | None = None, lookups: dict[str, dict[str, Any]] | None = None) -> dict[str, Any]:
    lookups = lookups or {}
    metadata: dict[str, Any] = {}
    matched_fields = ["text"]
    title = _build_chunk_title(source_type=chunk.source_type, title=getattr(chunk.upload, "name", ""), meeting_title=getattr(chunk.meeting, "title", ""))
    if chunk.source_type == ContextChunk.SourceType.TRANSCRIPT_SEGMENT:
        segment = lookups.get("transcripts", {}).get(chunk.source_id)
        if segment is not None:
            metadata = {"speaker": segment.speaker, "created_at": segment.created_at.isoformat()}
    elif chunk.source_type == ContextChunk.SourceType.DECISION:
        decision = lookups.get("decisions", {}).get(chunk.source_id)
        if decision is not None:
            title = decision.title or title
            metadata = {"status": decision.status, "decided_by": decision.decided_by, "created_at": decision.created_at.isoformat()}
            matched_fields = ["title", "description"]
    elif chunk.source_type == ContextChunk.SourceType.ACTION_ITEM:
        action_item = lookups.get("actions", {}).get(chunk.source_id)
        if action_item is not None:
            title = action_item.title or title
            metadata = {
                "status": action_item.status,
                "owner_label": action_item.owner_label,
                "completed_at": action_item.completed_at.isoformat() if action_item.completed_at else None,
                "created_at": action_item.created_at.isoformat(),
                "completion_notes": str((action_item.metadata or {}).get("completion_notes", "") or ""),
            }
            matched_fields = ["title", "description"]
    elif chunk.source_type == ContextChunk.SourceType.UPLOADED_CONTEXT:
        metadata = {"upload_name": chunk.upload.name if chunk.upload else "", "created_at": chunk.created_at.isoformat()}
    result = {
        "id": str(chunk.id),
        "text": chunk.text,
        "source_type": chunk.source_type,
        "source_id": str(chunk.source_id) if chunk.source_id else None,
        "meeting_id": str(chunk.meeting_id) if chunk.meeting_id else None,
        "meeting_title": chunk.meeting.title if chunk.meeting_id and chunk.meeting else None,
        "title": title,
        "snippet": chunk.text[:280],
        "score": score,
        "method": method,
        "explain": build_memory_explain(
            query=query,
            matched_fields=matched_fields,
            reason="Cosine distance on workspace corpus vectors" if method == "vector" else "Keyword fallback on workspace corpus text",
            provider_status=provider_status,
            method=method,
        ),
        "metadata": metadata,
    }
    if distance is not None:
        result["distance"] = distance
    return result


def retrieve_context(workspace, query: str, *, limit: int = 5, meeting_id: str | None = None, source_types: list[str] | None = None) -> list[dict]:
    if not query.strip() or limit <= 0:
        return []
    limit = min(limit, 30)
    chunk_qs = _filtered_context_chunks(workspace, meeting_id=meeting_id, source_types=source_types)
    provider_status = "embedding_disabled"
    if settings.EMBEDDINGS_ENABLED and chunk_qs.filter(embedding__isnull=False).exists():
        try:
            assert_provider_available("embedding")
            query_embedding = embed_query(query)
            record_provider_success("embedding")
            provider_status = "embedding_ok"
        except ProviderCircuitOpen:
            query_embedding = fallback_embedding(query)
            provider_status = "embedding_circuit_open"
        except Exception as exc:
            error = safe_provider_error(exc)
            record_provider_failure("embedding", error)
            query_embedding = fallback_embedding(query)
            provider_status = f"embedding_fallback:{error[:120]}"
        try:
            chunks = list(
                chunk_qs.filter(embedding__isnull=False)
                .annotate(distance=CosineDistance("embedding", query_embedding))
                .order_by("distance", "-created_at")[:limit]
            )
            lookups = _hydrate_context_metadata(chunks)
            return [
                _serialize_context_result(
                    chunk,
                    query=query,
                    method="vector",
                    score=max(0.0, 1.0 - float(chunk.distance)),
                    distance=float(chunk.distance),
                    provider_status=provider_status,
                    lookups=lookups,
                )
                for chunk in chunks
            ]
        except Exception:
            provider_status = "keyword_fallback"
    terms = [term.lower() for term in query.split() if len(term) >= 2]
    chunks = list(chunk_qs.order_by("-created_at")[:200])
    scored = []
    for chunk in chunks:
        text_l = chunk.text.lower()
        score = sum(text_l.count(term) for term in terms)
        if score:
            scored.append((score, chunk))
    scored.sort(key=lambda item: (item[0], item[1].created_at), reverse=True)
    selected = [chunk for score, chunk in scored[:limit]]
    lookups = _hydrate_context_metadata(selected)
    return [
        _serialize_context_result(chunk, query=query, method="keyword_fallback", score=float(score), provider_status=provider_status, lookups=lookups)
        for score, chunk in scored[:limit]
    ]


def serialize_action_item_payload(item: ActionItem) -> dict[str, Any]:
    return {
        "id": str(item.id),
        "workspace": str(item.workspace_id),
        "meeting": str(item.meeting_id),
        "transcript_segment": str(item.transcript_segment_id) if item.transcript_segment_id else None,
        "title": item.title,
        "description": item.description,
        "status": item.status,
        "source": item.source,
        "owner_label": item.owner_label,
        "due_at": item.due_at.isoformat() if item.due_at else None,
        "completed_at": item.completed_at.isoformat() if item.completed_at else None,
        "confidence": item.confidence,
        "metadata": item.metadata,
        "created_at": item.created_at.isoformat(),
        "updated_at": item.updated_at.isoformat(),
    }


@transaction.atomic
def create_meeting_decision(**data) -> MeetingDecision:
    decision = MeetingDecision.objects.create(**data)
    index_memory_source(
        decision.workspace,
        source_type=ContextChunk.SourceType.DECISION,
        source_id=decision.id,
        meeting=decision.meeting,
        title=decision.title,
        text="\n".join(part for part in [decision.title, decision.description] if part),
    )
    emit_event(
        workspace=decision.workspace,
        aggregate_type="decision",
        aggregate_id=str(decision.id),
        event_type="decision.created",
        payload={
            "meeting_id": str(decision.meeting_id),
            "decision_id": str(decision.id),
            "decision": {
                "id": str(decision.id),
                "workspace": str(decision.workspace_id),
                "meeting": str(decision.meeting_id),
                "transcript_segment": str(decision.transcript_segment_id) if decision.transcript_segment_id else None,
                "title": decision.title,
                "description": decision.description,
                "status": decision.status,
                "source": decision.source,
                "decided_by": decision.decided_by,
                "decided_at": decision.decided_at.isoformat() if decision.decided_at else None,
                "confidence": decision.confidence,
                "metadata": decision.metadata,
                "created_at": decision.created_at.isoformat(),
                "updated_at": decision.updated_at.isoformat(),
            },
        },
    )
    return decision


@transaction.atomic
def create_action_item(**data) -> ActionItem:
    item = ActionItem.objects.create(**data)
    index_memory_source(
        item.workspace,
        source_type=ContextChunk.SourceType.ACTION_ITEM,
        source_id=item.id,
        meeting=item.meeting,
        title=item.title,
        text="\n".join(part for part in [item.title, item.description] if part),
    )
    emit_event(
        workspace=item.workspace,
        aggregate_type="action_item",
        aggregate_id=str(item.id),
        event_type="action_item.created",
        payload={
            "meeting_id": str(item.meeting_id),
            "action_item_id": str(item.id),
            "action_item": serialize_action_item_payload(item),
        },
    )
    return item


@transaction.atomic
def complete_action_item(*, action_item: ActionItem, status: str, completion_notes: str | None) -> ActionItem:
    metadata = dict(action_item.metadata or {})
    existing_notes = str(metadata.get("completion_notes", "") or "")
    next_notes = existing_notes if completion_notes is None else completion_notes
    next_completed_at = timezone.now() if status == ActionItem.Status.DONE else None
    if action_item.status == status and existing_notes == next_notes:
        return action_item
    metadata["completion_notes"] = next_notes
    action_item.status = status
    action_item.completed_at = next_completed_at
    action_item.metadata = metadata
    action_item.save(update_fields=["status", "completed_at", "metadata", "updated_at"])
    emit_event(
        workspace=action_item.workspace,
        aggregate_type="action_item",
        aggregate_id=str(action_item.id),
        event_type="action_item.completed",
        payload={
            "meeting_id": str(action_item.meeting_id),
            "action_item_id": str(action_item.id),
            "action_item": serialize_action_item_payload(action_item),
        },
    )
    return action_item


def bounded_artifact_context(artifact: GeneratedArtifact, *, limit: int = 5) -> dict[str, Any]:
    segments = list(TranscriptSegment.objects.filter(workspace=artifact.workspace, meeting=artifact.meeting).order_by("-created_at")[:limit])
    segments.reverse()
    return {
        "transcript_segments": [
            {
                "id": str(segment.id),
                "speaker": segment.speaker,
                "text": segment.text[:500],
                "created_at": segment.created_at.isoformat(),
            }
            for segment in segments
        ],
        "segment_count": len(segments),
        "limit": limit,
    }


def request_artifact(artifact: GeneratedArtifact) -> JobRun:
    job_input = {"artifact_id": str(artifact.id), "meeting_id": str(artifact.meeting_id)}
    if artifact.kind == GeneratedArtifact.Kind.CANVAS:
        job_input["bounded_context"] = bounded_artifact_context(artifact)
    job = JobRun.objects.create(
        workspace=artifact.workspace,
        job_type=f"artifact.{artifact.kind}",
        provider="local-template",
        input=job_input,
    )
    artifact.status = "queued"
    artifact.save(update_fields=["status", "updated_at"])
    emit_event(
        workspace=artifact.workspace,
        aggregate_type="artifact",
        aggregate_id=str(artifact.id),
        event_type="artifact.queued",
        payload={"artifact_id": str(artifact.id), "job_id": str(job.id), "meeting_id": str(artifact.meeting_id), "kind": artifact.kind, "status": artifact.status},
    )

    def enqueue() -> None:
        from .tasks import generate_artifact

        generate_artifact.apply_async(args=[str(artifact.id), str(job.id)], queue=settings.CELERY_QUEUE_ARTIFACTS)

    transaction.on_commit(enqueue)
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
    try:
        return AudioChunk.objects.create(
            workspace=workspace,
            meeting=meeting,
            storage_path=absolute_path,
            start_ms=start_ms,
            end_ms=end_ms,
            status="queued",
        )
    except Exception:
        try:
            Path(absolute_path).unlink(missing_ok=True)
        except OSError:
            pass
        raise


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

    def enqueue() -> None:
        from .tasks import transcribe_audio_chunk

        transcribe_audio_chunk.apply_async(args=[str(audio_chunk.id), str(job.id)], queue=settings.CELERY_QUEUE_STT)

    transaction.on_commit(enqueue)
    return job


@transaction.atomic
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

    def enqueue() -> None:
        from .tasks import generate_with_ollama

        generate_with_ollama.apply_async(args=[str(job.id)], queue=settings.CELERY_QUEUE_LLM)

    transaction.on_commit(enqueue)
    return job


@transaction.atomic
def request_research_search(*, workspace, meeting, query: str, max_results: int | None = None) -> JobRun:
    job = JobRun.objects.create(
        workspace=workspace,
        job_type="research.search",
        provider="searxng",
        input={"meeting_id": str(meeting.id), "query": query, "max_results": max_results or settings.SEARXNG_MAX_RESULTS},
    )
    research_task = ResearchTask.objects.create(
        workspace=workspace,
        meeting=meeting,
        job=job,
        query=query,
        trigger_source=ResearchTask.TriggerSource.MANUAL,
        status=ResearchTask.Status.QUEUED,
        metadata={"max_results": max_results or settings.SEARXNG_MAX_RESULTS},
    )
    job.input["research_task_id"] = str(research_task.id)
    job.save(update_fields=["input", "updated_at"])
    emit_event(
        workspace=workspace,
        aggregate_type="research_task",
        aggregate_id=str(research_task.id),
        event_type="research.queued",
        payload={"job_id": str(job.id), "research_task_id": str(research_task.id), "meeting_id": str(meeting.id), "query": query},
    )
    def enqueue() -> None:
        from .tasks import run_searxng_search

        run_searxng_search.apply_async(args=[str(job.id)], queue=settings.CELERY_QUEUE_RESEARCH)

    transaction.on_commit(enqueue)
    return job


def stable_hash(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def mark_provider_failure(provider: str, error: str):
    from .provider_health import record_provider_failure

    return record_provider_failure(provider, error)
