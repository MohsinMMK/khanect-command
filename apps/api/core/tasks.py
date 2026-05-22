"""Celery tasks."""
from __future__ import annotations

import logging
import time
from typing import Any

from celery.signals import task_failure, task_postrun, task_prerun
from django.conf import settings
from django.db import transaction

from config.celery import app

from .agentic import build_agentic_plan
from .artifacts import generate_artifact_content
from .jobs import fail_job, start_job, succeed_job, JobStartResult
from .models import ApprovalRequest, AudioChunk, CanvasScene, GeneratedArtifact, JobRun, MeetingCommand, MeetingSummary, MemoryProposal, ProviderCredential, ResearchResult, ResearchTask, ToolCall, WorkflowRun, Workspace
from .outbox import dispatch_pending_events
from .logging import duration_ms, emit_structured, safe_error
from .provider_health import ProviderCircuitOpen, assert_provider_available, provider_unavailable_message, record_provider_failure, record_provider_success, safe_provider_error
from .providers import FasterWhisperProvider, OllamaProvider, OpenAIProvider, SearxngProvider
from .secrets import decrypt_secret
from .services import create_transcript_segment, emit_event, request_agentic_workflow, request_artifact, request_research_search, request_summary_update, serialize_approval_payload, serialize_command_payload, serialize_memory_proposal_payload, serialize_summary_payload, serialize_tool_call_payload, serialize_workflow_run_payload

task_logger = logging.getLogger("core.task")
_task_starts: dict[str, float] = {}


def _job_from_start(start: JobStartResult) -> JobRun | None:
    return start.job


def _should_skip_job(start: JobStartResult) -> bool:
    return bool(start.job and not start.started)


def _skip_payload(start: JobStartResult) -> dict:
    job = start.job
    return {
        "job_id": str(job.id) if job else None,
        "status": job.status if job else "missing",
        "reason": start.reason,
        "output": job.output if job else {},
    }


RETRY_COUNTDOWNS = {
    "stt": [10, 30],
    "llm": [5],
    "research": [30, 120],
    "artifacts": [10],
}


def _attempt_current(job: JobRun | None, attempt: int | None) -> bool:
    if job is None or attempt is None:
        return True
    return JobRun.objects.filter(id=job.id, status=JobRun.Status.RUNNING, attempts=attempt).exists()


def _is_nonretryable_error(exc: Exception) -> bool:
    text = str(exc).lower()
    return isinstance(exc, (ProviderCircuitOpen, ValueError, PermissionError)) or "does not match" in text or "validation" in text or "unsupported" in text


def _retry_after_failure(task, job: JobRun | None, exc: Exception, category: str):
    if _is_nonretryable_error(exc):
        raise exc
    if job is None or job.status == JobRun.Status.DEAD_LETTER:
        raise exc
    countdowns = RETRY_COUNTDOWNS.get(category, [])
    if not countdowns or job.attempts >= job.max_attempts:
        raise exc
    countdown = countdowns[min(max(job.attempts - 1, 0), len(countdowns) - 1)]
    raise task.retry(exc=exc, countdown=countdown, max_retries=max(job.max_attempts - 1, 0))


@task_prerun.connect
def log_task_started(sender=None, task_id=None, task=None, args=None, kwargs=None, **extra):
    task_name = getattr(sender, "name", None) or getattr(task, "name", None) or "unknown"
    key = task_id or task_name
    _task_starts[key] = time.perf_counter()
    emit_structured(task_logger, logging.INFO, "task.started", task_id=task_id, task_name=task_name)


@task_postrun.connect
def log_task_completed(sender=None, task_id=None, task=None, retval=None, state=None, **extra):
    task_name = getattr(sender, "name", None) or getattr(task, "name", None) or "unknown"
    key = task_id or task_name
    started = _task_starts.pop(key, None)
    emit_structured(task_logger, logging.INFO, "task.completed", task_id=task_id, task_name=task_name, state=state, duration_ms=duration_ms(started) if started else None)


@task_failure.connect
def log_task_failed(sender=None, task_id=None, exception=None, einfo=None, **extra):
    task_name = getattr(sender, "name", None) or "unknown"
    started = _task_starts.pop(task_id, None) if task_id else None
    emit_structured(task_logger, logging.ERROR, "task.failed", task_id=task_id, task_name=task_name, duration_ms=duration_ms(started) if started else None, error=safe_error(exception or "task failed"))


@app.task(name="core.health_probe")
def health_probe() -> str:
    return "ok"


def _persist_transcript_segments(
    *,
    audio_chunk,
    raw_segments: list[dict[str, Any]],
    full_text: str,
    confidence: float | None,
) -> list[dict[str, str]]:
    """Diarize raw Whisper segments and create TranscriptSegment rows.

    Returns a list of dicts with 'id', 'speaker', 'text' keys — one per
    speaker turn (or one entry for undiarized fallback).
    """
    from .diarization import detect_speakers

    speaker_turns = detect_speakers(raw_segments) if raw_segments else []
    entries: list[dict[str, str]] = []

    if speaker_turns:
        for turn in speaker_turns:
            # offset segment timestamps by chunk start for meeting-level positioning
            first_seg = turn.segments[0]
            last_seg = turn.segments[-1]
            start_ms = audio_chunk.start_ms + int(first_seg.get("start", 0.0) * 1000)
            end_ms = audio_chunk.start_ms + int(last_seg.get("end", 0.0) * 1000) if last_seg.get("end") else None
            db_segment = create_transcript_segment(
                workspace=audio_chunk.workspace,
                meeting=audio_chunk.meeting,
                speaker=turn.speaker,
                text=turn.full_text,
                source="audio_chunk",
                start_ms=start_ms,
                end_ms=end_ms or start_ms + 1000,
                confidence=confidence,
            )
            entries.append({"id": str(db_segment.id), "speaker": turn.speaker, "text": db_segment.text})
    else:
        db_segment = create_transcript_segment(
            workspace=audio_chunk.workspace,
            meeting=audio_chunk.meeting,
            speaker="",
            text=full_text,
            source="audio_chunk",
            start_ms=audio_chunk.start_ms,
            end_ms=audio_chunk.end_ms,
            confidence=confidence,
        )
        entries.append({"id": str(db_segment.id), "speaker": "", "text": db_segment.text})

    return entries


@app.task(name="core.dispatch_outbox_events")
def dispatch_outbox_events(limit: int | None = None) -> dict:
    dispatch_limit = limit if limit is not None else settings.OUTBOX_DISPATCH_LIMIT
    return dispatch_pending_events(limit=dispatch_limit)


@app.task(name="core.transcribe_audio_chunk", bind=True)
def transcribe_audio_chunk(self, audio_chunk_id: str, job_id: str | None = None) -> dict:
    audio_chunk = AudioChunk.objects.select_related("workspace", "meeting").get(id=audio_chunk_id)
    job = JobRun.objects.filter(id=job_id).first() if job_id else None
    start = start_job(job, category="stt") if job else None
    if start and _should_skip_job(start):
        return _skip_payload(start)
    job = _job_from_start(start) if start else None
    attempt = start.attempt_number if start else None
    if job and not _attempt_current(job, attempt):
        return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
    try:
        assert_provider_available("faster-whisper")
        try:
            result = FasterWhisperProvider().transcribe_chunk(audio_chunk.storage_path)
        except Exception as exc:
            record_provider_failure("faster-whisper", safe_provider_error(exc))
            raise
        if not result.ok:
            record_provider_failure("faster-whisper", result.error or "faster-whisper transcription failed")
            raise RuntimeError(result.error or "faster-whisper transcription failed")
        text = str(result.data.get("text", "")).strip()
        if not text:
            error = "faster-whisper returned empty transcript"
            record_provider_failure("faster-whisper", error)
            raise RuntimeError(error)
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        record_provider_success("faster-whisper")
        created_segments = _persist_transcript_segments(
            audio_chunk=audio_chunk,
            raw_segments=result.data.get("segments", []),
            full_text=text,
            confidence=result.data.get("language_probability"),
        )
        audio_chunk.status = "transcribed"
        audio_chunk.last_error = ""
        audio_chunk.attempts += 1
        audio_chunk.save(update_fields=["status", "last_error", "attempts", "updated_at"])
        transcript_segment_id = created_segments[0]["id"] if created_segments else None
        output = {
            "audio_chunk_id": str(audio_chunk.id),
            "transcript_segment_id": transcript_segment_id,
            "created_segments": created_segments,
            "language": result.data.get("language"),
            "language_probability": result.data.get("language_probability"),
            "segments": result.data.get("segments", []),
        }
        if job:
            job = succeed_job(job, expected_attempt=attempt, output=output).job
        emit_event(
            workspace=audio_chunk.workspace,
            aggregate_type="audio_chunk",
            aggregate_id=str(audio_chunk.id),
            event_type="audio_chunk.transcribed",
            payload={**output, "meeting_id": str(audio_chunk.meeting_id), "job_id": str(job.id) if job else None},
        )
        return output
    except ProviderCircuitOpen as exc:
        error = provider_unavailable_message("faster-whisper")
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        audio_chunk.status = "failed"
        audio_chunk.last_error = error[:4000]
        audio_chunk.attempts += 1
        audio_chunk.save(update_fields=["status", "last_error", "attempts", "updated_at"])
        if job:
            job = fail_job(job, error, expected_attempt=attempt, terminal=True).job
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
        _retry_after_failure(self, job, exc, "stt")
    except Exception as exc:
        error = safe_provider_error(exc)
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        audio_chunk.status = "failed"
        audio_chunk.last_error = error[:4000]
        audio_chunk.attempts += 1
        audio_chunk.save(update_fields=["status", "last_error", "attempts", "updated_at"])
        if job:
            job = fail_job(job, error, expected_attempt=attempt, terminal=_is_nonretryable_error(exc)).job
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
        _retry_after_failure(self, job, exc, "stt")


@app.task(name="core.generate_with_ollama", bind=True)
def generate_with_ollama(self, job_id: str) -> dict:
    job = JobRun.objects.select_related("workspace").get(id=job_id)
    start = start_job(job, category="llm")
    if _should_skip_job(start):
        return _skip_payload(start)
    job = start.job
    attempt = start.attempt_number
    try:
        prompt = str(job.input.get("prompt", "")).strip()
        assert_provider_available("ollama")
        try:
            result = OllamaProvider().generate(prompt)
        except Exception as exc:
            record_provider_failure("ollama", safe_provider_error(exc))
            raise
        if not result.ok:
            record_provider_failure("ollama", result.error or "ollama generation failed")
            raise RuntimeError(result.error or "ollama generation failed")
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        record_provider_success("ollama")
        output = {
            "job_id": str(job.id),
            "meeting_id": job.input.get("meeting_id"),
            "purpose": job.input.get("purpose", "generate"),
            **result.data,
        }
        job = succeed_job(job, expected_attempt=attempt, output=output).job
        emit_event(
            workspace=job.workspace,
            aggregate_type="job",
            aggregate_id=str(job.id),
            event_type="llm.completed",
            payload=output,
        )
        return output
    except ProviderCircuitOpen as exc:
        error = provider_unavailable_message("ollama")
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        job = fail_job(job, error, expected_attempt=attempt, terminal=True).job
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
        _retry_after_failure(self, job, exc, "llm")
    except Exception as exc:
        error = safe_error(exc)
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        job = fail_job(job, error, expected_attempt=attempt, terminal=_is_nonretryable_error(exc)).job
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
        _retry_after_failure(self, job, exc, "llm")


@app.task(name="core.process_meeting_command", bind=True)
def process_meeting_command(self, command_id: str, job_id: str | None = None) -> dict:
    mismatch_error = None
    with transaction.atomic():
        command = MeetingCommand.objects.select_for_update().select_related("workspace", "meeting").get(id=command_id)
        job = JobRun.objects.filter(id=job_id or command.job_id).first()
        if job and (job.workspace_id != command.workspace_id or str(job.input.get("meeting_id")) != str(command.meeting_id) or str(job.input.get("command_id")) != str(command.id)):
            start = start_job(job, category="command")
            if start.started or start.reason == "running":
                fail_job(job, "command job does not match command", expected_attempt=start.attempt_number, terminal=True)
            mismatch_error = RuntimeError("command job does not match command")
        elif command.status in [MeetingCommand.Status.COMPLETED, MeetingCommand.Status.UNSUPPORTED] and (job is None or job.status == JobRun.Status.SUCCEEDED):
            return {"job_id": str(job.id) if job else None, "meeting_id": str(command.meeting_id), "command_id": str(command.id), "command": serialize_command_payload(command)}
        else:
            attempt = None
            if job and job.status != JobRun.Status.SUCCEEDED:
                start = start_job(job, category="command")
                if _should_skip_job(start):
                    return _skip_payload(start)
                job = start.job
                attempt = start.attempt_number
            command.status = MeetingCommand.Status.RUNNING
            command.error_message = ""
            command.save(update_fields=["status", "error_message", "updated_at"])
    if mismatch_error:
        raise mismatch_error
    emit_event(
        workspace=command.workspace,
        aggregate_type="meeting_command",
        aggregate_id=str(command.id),
        event_type="meeting.command.running",
        payload={"meeting_id": str(command.meeting_id), "command_id": str(command.id), "job_id": str(job.id) if job else None, "command": serialize_command_payload(command)},
    )
    try:
        from .commands import classify_command

        intent = classify_command(command.command_text)
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        command.command_type = intent.command_type
        if intent.command_type == MeetingCommand.CommandType.SUMMARY_REFRESH:
            summary = request_summary_update(workspace=command.workspace, meeting=command.meeting, trigger="command", source=MeetingSummary.Source.MANUAL)
            command.status = MeetingCommand.Status.COMPLETED
            command.result = {"summary_id": str(summary.id), "summary_status": summary.status}
            command.result_text = "Summary refresh queued."
        elif intent.command_type == MeetingCommand.CommandType.RESEARCH_SEARCH:
            child_job = request_research_search(workspace=command.workspace, meeting=command.meeting, query=intent.payload.get("query") or command.command_text)
            command.status = MeetingCommand.Status.COMPLETED
            command.result = {"job_id": str(child_job.id), "query": child_job.input.get("query")}
            command.result_text = "Research job queued."
        elif intent.command_type == MeetingCommand.CommandType.ARTIFACT_REQUEST:
            artifact = GeneratedArtifact.objects.create(
                workspace=command.workspace,
                meeting=command.meeting,
                kind=intent.payload.get("kind") or GeneratedArtifact.Kind.CHART,
                title=intent.payload.get("title") or "Meeting artifact",
                status="queued",
            )
            child_job = request_artifact(artifact)
            command.status = MeetingCommand.Status.COMPLETED
            command.result = {"artifact_id": str(artifact.id), "job_id": str(child_job.id), "kind": artifact.kind}
            command.result_text = "Artifact job queued."
        elif intent.command_type == MeetingCommand.CommandType.AGENTIC_WORKFLOW:
            workflow = request_agentic_workflow(
                workspace=command.workspace,
                meeting=command.meeting,
                workflow_type=intent.payload.get("workflow_type") or "war_room",
                prompt=intent.payload.get("prompt") or command.command_text,
            )
            command.status = MeetingCommand.Status.COMPLETED
            command.result = {"workflow_run_id": str(workflow.id), "job_id": str(workflow.job_id), "workflow_type": workflow.workflow_type}
            command.result_text = "Agent War Room workflow queued."
        else:
            command.status = MeetingCommand.Status.UNSUPPORTED
            command.result = intent.payload
            command.result_text = intent.payload.get("reason", "Unsupported command.")
        with transaction.atomic():
            command.save(update_fields=["command_type", "status", "result", "result_text", "updated_at"])
            output = {"job_id": str(job.id) if job else None, "meeting_id": str(command.meeting_id), "command_id": str(command.id), "command": serialize_command_payload(command)}
            if job:
                job = succeed_job(job, expected_attempt=attempt, output=output).job
            emit_event(
                workspace=command.workspace,
                aggregate_type="meeting_command",
                aggregate_id=str(command.id),
                event_type="meeting.command.completed" if command.status == MeetingCommand.Status.COMPLETED else "meeting.command.unsupported",
                payload=output,
            )
        return output
    except Exception as exc:
        error = str(exc)
        command.status = MeetingCommand.Status.FAILED
        command.error_message = error[:4000]
        with transaction.atomic():
            command.save(update_fields=["command_type", "status", "error_message", "updated_at"])
            if job:
                job = fail_job(job, error, expected_attempt=attempt, terminal=_is_nonretryable_error(exc)).job
            payload = {"job_id": str(job.id) if job else None, "meeting_id": str(command.meeting_id), "command_id": str(command.id), "status": command.status, "error": command.error_message, "command": serialize_command_payload(command)}
            emit_event(
                workspace=command.workspace,
                aggregate_type="meeting_command",
                aggregate_id=str(command.id),
                event_type="meeting.command.failed",
                payload=payload,
            )
        _retry_after_failure(self, job, exc, "llm")


@app.task(name="core.run_agentic_workflow", bind=True)
def run_agentic_workflow(self, workflow_id: str) -> dict:
    with transaction.atomic():
        workflow = WorkflowRun.objects.select_for_update().get(id=workflow_id)
        job = JobRun.objects.select_for_update().filter(id=workflow.job_id).first() if workflow.job_id else None
        if job:
            if job.workspace_id != workflow.workspace_id or str(job.input.get("meeting_id")) != str(workflow.meeting_id) or str(job.input.get("workflow_run_id")) != str(workflow.id):
                raise RuntimeError("agentic workflow job does not match workflow")
        existing_approval = ApprovalRequest.objects.filter(workflow=workflow).order_by("created_at").first()
        existing_memory = MemoryProposal.objects.filter(workflow=workflow).order_by("created_at").first()
        existing_tool_count = ToolCall.objects.filter(workflow=workflow).count()
        if existing_approval or workflow.status in {"paused_for_approval", "succeeded"} or (job and job.status == JobRun.Status.SUCCEEDED):
            return {
                "job_id": str(job.id) if job else None,
                "meeting_id": str(workflow.meeting_id),
                "workflow_run_id": str(workflow.id),
                "status": workflow.status,
                "runtime": workflow.metadata.get("runtime", "unknown"),
                "agent_activity_count": len(workflow.metadata.get("agent_activity", [])) or existing_tool_count,
                "approval_request_id": str(existing_approval.id) if existing_approval else None,
                "memory_proposal_id": str(existing_memory.id) if existing_memory else None,
            }
        attempt = None
        if job:
            start = start_job(job, category="agentic")
            if _should_skip_job(start):
                return _skip_payload(start)
            job = start.job
            attempt = start.attempt_number
        if existing_tool_count:
            ToolCall.objects.filter(workflow=workflow).delete()
        workflow.status = "running"
        workflow.save(update_fields=["status", "updated_at"])
    emit_event(
        workspace=workflow.workspace,
        aggregate_type="workflow_run",
        aggregate_id=str(workflow.id),
        event_type="workflow.run.started",
        payload={"meeting_id": str(workflow.meeting_id), "workflow_run_id": str(workflow.id), "job_id": str(job.id) if job else None, "workflow": serialize_workflow_run_payload(workflow)},
    )
    try:
        prompt = str(workflow.metadata.get("prompt") or (job.input.get("prompt") if job else "") or "").strip()
        options = workflow.metadata.get("options") or (job.input.get("options") if job else {}) or {}
        assert_provider_available("agno")
        try:
            plan = build_agentic_plan(meeting=workflow.meeting, workflow_type=workflow.workflow_type, prompt=prompt, options=options)
        except Exception as exc:
            record_provider_failure("agno", safe_provider_error(exc))
            raise
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        record_provider_success("agno")
        activity = []
        for step in plan["steps"]:
            tool_call = ToolCall.objects.create(
                workspace=workflow.workspace,
                meeting=workflow.meeting,
                workflow=workflow,
                job=job,
                tool_name=step.tool_name,
                status="succeeded",
                input={"agent": step.agent, "task": step.current_task, "prompt": prompt},
                output={**step.output, "agent": step.agent, "confidence": step.confidence, "requires_approval": step.requires_approval},
            )
            activity.append(
                {
                    "agent": step.agent,
                    "tool_call_id": str(tool_call.id),
                    "tool_name": step.tool_name,
                    "status": tool_call.status,
                    "current_task": step.current_task,
                    "confidence": step.confidence,
                    "output": step.output,
                    "requires_approval": step.requires_approval,
                    "updated_at": tool_call.updated_at.isoformat(),
                }
            )
            emit_event(
                workspace=workflow.workspace,
                aggregate_type="tool_call",
                aggregate_id=str(tool_call.id),
                event_type="agent.tool.succeeded",
                payload={"meeting_id": str(workflow.meeting_id), "workflow_run_id": str(workflow.id), "tool_call": serialize_tool_call_payload(tool_call)},
            )

        approval = ApprovalRequest.objects.create(
            workspace=workflow.workspace,
            meeting=workflow.meeting,
            workflow=workflow,
            job=job,
            action_type="save_memory",
            title="Approve durable memory write",
            payload=plan["approval_payload"],
        )
        memory_payload = plan["memory_proposal"]
        memory = MemoryProposal.objects.create(
            workspace=workflow.workspace,
            meeting=workflow.meeting,
            workflow=workflow,
            approval=approval,
            fact=memory_payload["fact"],
            source=memory_payload["source"],
            scope=memory_payload["scope"],
            sensitivity=memory_payload["sensitivity"],
            confidence=memory_payload["confidence"],
            metadata=memory_payload["metadata"],
        )
        workflow.status = "paused_for_approval"
        workflow.metadata = {
            **workflow.metadata,
            "runtime": plan["runtime"],
            "agent_activity": activity,
            "simulation_outputs": plan["simulation_outputs"],
            "stakeholder_panel": plan["stakeholder_panel"],
            "approval_policy": "approve_to_act",
        }
        workflow.save(update_fields=["status", "metadata", "updated_at"])
        output = {
            "job_id": str(job.id) if job else None,
            "meeting_id": str(workflow.meeting_id),
            "workflow_run_id": str(workflow.id),
            "status": workflow.status,
            "runtime": plan["runtime"],
            "agent_activity_count": len(activity),
            "approval_request_id": str(approval.id),
            "memory_proposal_id": str(memory.id),
        }
        if job:
            job = succeed_job(job, expected_attempt=attempt, output=output).job
        emit_event(
            workspace=workflow.workspace,
            aggregate_type="workflow_run",
            aggregate_id=str(workflow.id),
            event_type="workflow.run.paused_for_approval",
            payload={
                **output,
                "workflow": serialize_workflow_run_payload(workflow),
                "approval_request": serialize_approval_payload(approval),
                "memory_proposal": serialize_memory_proposal_payload(memory),
            },
        )
        return output
    except ProviderCircuitOpen as exc:
        error = provider_unavailable_message("agno")
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        workflow.status = "failed"
        workflow.metadata = {**workflow.metadata, "error": error[:4000]}
        workflow.save(update_fields=["status", "metadata", "updated_at"])
        if job:
            job = fail_job(job, error, expected_attempt=attempt, terminal=True).job
        emit_event(
            workspace=workflow.workspace,
            aggregate_type="workflow_run",
            aggregate_id=str(workflow.id),
            event_type="workflow.run.failed",
            payload={"job_id": str(job.id) if job else None, "meeting_id": str(workflow.meeting_id), "workflow_run_id": str(workflow.id), "status": workflow.status, "error": error},
        )
        _retry_after_failure(self, job, exc, "llm")
    except Exception as exc:
        error = safe_error(exc)
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        workflow.status = "failed"
        workflow.metadata = {**workflow.metadata, "error": error[:4000]}
        workflow.save(update_fields=["status", "metadata", "updated_at"])
        if job:
            job = fail_job(job, error, expected_attempt=attempt, terminal=_is_nonretryable_error(exc)).job
        emit_event(
            workspace=workflow.workspace,
            aggregate_type="workflow_run",
            aggregate_id=str(workflow.id),
            event_type="workflow.run.failed",
            payload={"job_id": str(job.id) if job else None, "meeting_id": str(workflow.meeting_id), "workflow_run_id": str(workflow.id), "status": workflow.status, "error": error},
        )
        _retry_after_failure(self, job, exc, "llm")


@app.task(name="core.update_meeting_summary", bind=True)
def update_meeting_summary(self, summary_id: str, job_id: str | None = None) -> dict:
    summary = MeetingSummary.objects.select_related("workspace", "meeting", "job").get(id=summary_id)
    job = JobRun.objects.filter(id=job_id or summary.job_id).first()
    if job and (job.workspace_id != summary.workspace_id or str(job.input.get("meeting_id")) != str(summary.meeting_id) or str(job.input.get("summary_id")) != str(summary.id)):
        raise RuntimeError("summary job does not match summary")
    attempt = None
    if job:
        start = start_job(job, category="summary")
        if _should_skip_job(start):
            return _skip_payload(start)
        job = start.job
        attempt = start.attempt_number
    summary.status = MeetingSummary.Status.RUNNING
    summary.error_message = ""
    summary.save(update_fields=["status", "error_message", "updated_at"])
    try:
        from django.conf import settings

        from .summaries import build_local_summary, build_summary_prompt, collect_summary_inputs, context_refs, parse_summary_response

        inputs = collect_summary_inputs(summary.meeting)
        prompt = build_summary_prompt(summary.meeting, **inputs)
        if summary.workspace.ai_provider == Workspace.AiProvider.OPENAI:
            credential = ProviderCredential.objects.filter(
                workspace=summary.workspace,
                provider=ProviderCredential.Provider.OPENAI,
                enabled=True,
                deleted_at__isnull=True,
            ).first()
            if credential is None or not credential.encrypted_secret:
                raise RuntimeError("OpenAI provider selected but no workspace API key is configured")
            if "summary" not in (credential.allowed_capabilities or []):
                raise RuntimeError("OpenAI provider is not enabled for summaries")
            model = credential.model or summary.workspace.ai_model or settings.OPENAI_DEFAULT_MODEL
            openai_provider = f"openai:{summary.workspace_id}"
            assert_provider_available(openai_provider)
            try:
                result = OpenAIProvider(api_key=decrypt_secret(credential.encrypted_secret), model=model).summarize(
                    prompt,
                    safety_identifier=f"workspace:{summary.workspace_id}:summary",
                )
            except Exception as exc:
                record_provider_failure(openai_provider, safe_provider_error(exc))
                raise
            if not result.ok:
                record_provider_failure(openai_provider, result.error or "openai summary failed")
                raise RuntimeError(result.error or "openai summary failed")
            try:
                parsed = result.data.get("json") or parse_summary_response(str(result.data.get("text", "")))
            except Exception as exc:
                record_provider_failure(openai_provider, safe_provider_error(exc))
                raise
            record_provider_success(openai_provider)
            model_name = model
            metadata = {"provider_status": result.data.get("status"), "status_code": result.data.get("status_code"), "provider": "openai", "store": settings.OPENAI_STORE_RESPONSES}
        elif summary.workspace.ai_provider == Workspace.AiProvider.OLLAMA and settings.OLLAMA_ENABLED:
            assert_provider_available("ollama")
            try:
                result = OllamaProvider().generate(prompt)
            except Exception as exc:
                record_provider_failure("ollama", safe_provider_error(exc))
                raise
            if not result.ok:
                record_provider_failure("ollama", result.error or "ollama summary failed")
                raise RuntimeError(result.error or "ollama summary failed")
            try:
                parsed = parse_summary_response(str(result.data.get("text", "")))
            except Exception as exc:
                record_provider_failure("ollama", safe_provider_error(exc))
                raise
            record_provider_success("ollama")
            model_name = str(result.data.get("model", ""))
            metadata = {"provider_status": result.data.get("status"), "status_code": result.data.get("status_code"), "provider": "ollama"}
        else:
            parsed = build_local_summary(
                summary.meeting,
                segments=inputs["segments"],
                decisions=inputs["decisions"],
                action_items=inputs["action_items"],
            )
            model_name = "local-extractive-beta"
            metadata = {"provider_status": "disabled", "provider": "local_extractive"}
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        summary.summary_text = parsed["summary_text"]
        summary.key_points = parsed["key_points"]
        summary.open_questions = parsed["open_questions"]
        summary.context_refs = context_refs(inputs["context_results"])
        summary.transcript_segment_count = len(inputs["segments"])
        summary.from_segment = inputs["segments"][0] if inputs["segments"] else None
        summary.to_segment = inputs["segments"][-1] if inputs["segments"] else None
        summary.model_name = model_name
        summary.status = MeetingSummary.Status.READY
        summary.metadata = metadata
        summary.save(
            update_fields=[
                "summary_text",
                "key_points",
                "open_questions",
                "context_refs",
                "transcript_segment_count",
                "from_segment",
                "to_segment",
                "model_name",
                "status",
                "metadata",
                "updated_at",
            ]
        )
        output = {"job_id": str(job.id) if job else None, "meeting_id": str(summary.meeting_id), "summary_id": str(summary.id), "summary": serialize_summary_payload(summary)}
        if job:
            job = succeed_job(job, expected_attempt=attempt, output=output).job
        emit_event(
            workspace=summary.workspace,
            aggregate_type="meeting_summary",
            aggregate_id=str(summary.id),
            event_type="meeting.summary.updated",
            payload=output,
        )
        return output
    except ProviderCircuitOpen as exc:
        provider = "openai" if summary.workspace.ai_provider == Workspace.AiProvider.OPENAI else "ollama"
        error = provider_unavailable_message(provider)
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        summary.status = MeetingSummary.Status.FAILED
        summary.error_message = error[:4000]
        summary.save(update_fields=["status", "error_message", "updated_at"])
        if job:
            job = fail_job(job, error, expected_attempt=attempt, terminal=True).job
        payload = {
            "job_id": str(job.id) if job else None,
            "meeting_id": str(summary.meeting_id),
            "summary_id": str(summary.id),
            "status": summary.status,
            "error": summary.error_message,
            "summary": serialize_summary_payload(summary),
        }
        emit_event(
            workspace=summary.workspace,
            aggregate_type="meeting_summary",
            aggregate_id=str(summary.id),
            event_type="meeting.summary.failed",
            payload=payload,
        )
        _retry_after_failure(self, job, exc, "llm")
    except Exception as exc:
        error = safe_error(exc)
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        summary.status = MeetingSummary.Status.FAILED
        summary.error_message = error[:4000]
        summary.save(update_fields=["status", "error_message", "updated_at"])
        if job:
            job = fail_job(job, error, expected_attempt=attempt, terminal=_is_nonretryable_error(exc)).job
        payload = {
            "job_id": str(job.id) if job else None,
            "meeting_id": str(summary.meeting_id),
            "summary_id": str(summary.id),
            "status": summary.status,
            "error": summary.error_message,
            "summary": serialize_summary_payload(summary),
        }
        emit_event(
            workspace=summary.workspace,
            aggregate_type="meeting_summary",
            aggregate_id=str(summary.id),
            event_type="meeting.summary.failed",
            payload=payload,
        )
        _retry_after_failure(self, job, exc, "llm")


@app.task(name="core.run_searxng_search", bind=True)
def run_searxng_search(self, job_id: str) -> dict:
    job = JobRun.objects.select_related("workspace").get(id=job_id)
    start = start_job(job, category="research")
    if _should_skip_job(start):
        return _skip_payload(start)
    job = start.job
    attempt = start.attempt_number
    research_task_id = job.input.get("research_task_id")
    meeting_id = job.input.get("meeting_id")
    research_task = (
        ResearchTask.objects.filter(id=research_task_id, workspace=job.workspace, meeting_id=meeting_id).first()
        if research_task_id
        else None
    )
    workflow = None
    tool_call = None
    try:
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        if research_task_id and research_task is None:
            raise RuntimeError("research task does not match job workspace or meeting")
        if research_task:
            research_task.status = ResearchTask.Status.RUNNING
            research_task.save(update_fields=["status", "updated_at"])
        query = str(job.input.get("query", "")).strip()
        max_results = int(job.input.get("max_results") or 5)
        assert_provider_available("searxng")
        try:
            result = SearxngProvider().search(query, max_results=max_results)
        except Exception as exc:
            record_provider_failure("searxng", safe_provider_error(exc))
            raise
        if not result.ok:
            record_provider_failure("searxng", result.error or "searxng search failed")
            raise RuntimeError(result.error or "searxng search failed")
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        workflow = WorkflowRun.objects.create(
            workspace=job.workspace,
            meeting_id=meeting_id,
            job=job,
            workflow_type="research.search",
            status="running",
            metadata={"query": job.input.get("query")},
        )
        tool_call = ToolCall.objects.create(
            workspace=job.workspace,
            meeting_id=meeting_id,
            workflow=workflow,
            job=job,
            tool_name="searxng.search",
            status="running",
            input={"query": job.input.get("query"), "max_results": job.input.get("max_results")},
        )
        record_provider_success("searxng")
        output = {
            "job_id": str(job.id),
            "meeting_id": job.input.get("meeting_id"),
            **result.data,
        }
        job = succeed_job(job, expected_attempt=attempt, output=output).job
        if research_task:
            research_task.results.all().delete()
            rows = [
                ResearchResult(
                    workspace=research_task.workspace,
                    meeting=research_task.meeting,
                    task=research_task,
                    title=str(item.get("title", ""))[:300],
                    url=str(item.get("url", ""))[:1000],
                    snippet=str(item.get("content", "")),
                    source=str(item.get("source", ""))[:160],
                    score=item.get("score"),
                    published_at=str(item.get("published_at") or "")[:120],
                    metadata={"category": item.get("category")},
                )
                for item in output.get("results", [])
                if item.get("title") and item.get("url")
            ]
            ResearchResult.objects.bulk_create(rows)
            research_task.status = ResearchTask.Status.READY
            research_task.summary = f"{len(rows)} source-aware result(s) saved for: {research_task.query}"
            research_task.error_message = ""
            research_task.save(update_fields=["status", "summary", "error_message", "updated_at"])
        if tool_call:
            tool_call.status = "succeeded"
            tool_call.output = {"result_count": output.get("result_count", 0)}
            tool_call.save(update_fields=["status", "output", "updated_at"])
        if workflow:
            workflow.status = "succeeded"
            workflow.metadata = {"result_count": output.get("result_count", 0)}
            workflow.save(update_fields=["status", "metadata", "updated_at"])
        emit_event(
            workspace=job.workspace,
            aggregate_type="research_task" if research_task else "job",
            aggregate_id=str(research_task.id) if research_task else str(job.id),
            event_type="research.completed",
            payload={**output, "research_task_id": str(research_task.id) if research_task else None},
        )
        return output
    except ProviderCircuitOpen as exc:
        error = provider_unavailable_message("searxng")
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        job = fail_job(job, error, expected_attempt=attempt, terminal=True).job
        if research_task:
            research_task.status = ResearchTask.Status.FAILED
            research_task.error_message = error[:4000]
            research_task.save(update_fields=["status", "error_message", "updated_at"])
        if tool_call:
            tool_call.status = "failed"
            tool_call.error_message = error[:4000]
            tool_call.save(update_fields=["status", "error_message", "updated_at"])
        if workflow:
            workflow.status = "failed"
            workflow.metadata = {"error": error[:4000]}
            workflow.save(update_fields=["status", "metadata", "updated_at"])
        emit_event(
            workspace=job.workspace,
            aggregate_type="research_task" if research_task else "job",
            aggregate_id=str(research_task.id) if research_task else str(job.id),
            event_type="research.failed",
            payload={
                "job_id": str(job.id),
                "research_task_id": str(research_task.id) if research_task else None,
                "meeting_id": job.input.get("meeting_id"),
                "status": job.status,
                "error": error,
            },
        )
        _retry_after_failure(self, job, exc, "research")
    except Exception as exc:
        error = safe_error(exc)
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        job = fail_job(job, error, expected_attempt=attempt, terminal=_is_nonretryable_error(exc)).job
        if research_task:
            research_task.status = ResearchTask.Status.FAILED
            research_task.error_message = error[:4000]
            research_task.save(update_fields=["status", "error_message", "updated_at"])
        if tool_call:
            tool_call.status = "failed"
            tool_call.error_message = error[:4000]
            tool_call.save(update_fields=["status", "error_message", "updated_at"])
        if workflow:
            workflow.status = "failed"
            workflow.metadata = {"error": error[:4000]}
            workflow.save(update_fields=["status", "metadata", "updated_at"])
        emit_event(
            workspace=job.workspace,
            aggregate_type="research_task" if research_task else "job",
            aggregate_id=str(research_task.id) if research_task else str(job.id),
            event_type="research.failed",
            payload={
                "job_id": str(job.id),
                "research_task_id": str(research_task.id) if research_task else None,
                "meeting_id": job.input.get("meeting_id"),
                "status": job.status,
                "error": error,
            },
        )
        _retry_after_failure(self, job, exc, "research")


@app.task(name="core.generate_artifact", bind=True)
def generate_artifact(self, artifact_id: str, job_id: str | None = None) -> dict:
    artifact = GeneratedArtifact.objects.select_related("workspace", "meeting").get(id=artifact_id)
    job = JobRun.objects.filter(id=job_id).first() if job_id else None
    start = start_job(job, category="artifacts") if job else None
    if start and _should_skip_job(start):
        return _skip_payload(start)
    job = start.job if start else None
    attempt = start.attempt_number if start else None
    if job and not _attempt_current(job, attempt):
        return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
    artifact.status = "processing"
    artifact.error_message = ""
    artifact.save(update_fields=["status", "error_message", "updated_at"])
    emit_event(
        workspace=artifact.workspace,
        aggregate_type="artifact",
        aggregate_id=str(artifact.id),
        event_type="artifact.processing",
        payload={"artifact_id": str(artifact.id), "meeting_id": str(artifact.meeting_id), "kind": artifact.kind, "job_id": str(job.id) if job else None, "status": artifact.status},
    )
    try:
        assert_provider_available("artifacts")
        try:
            content = generate_artifact_content(artifact)
        except Exception as exc:
            record_provider_failure("artifacts", safe_provider_error(exc))
            raise
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        record_provider_success("artifacts")
        artifact.content_json = content
        artifact.status = "ready"
        artifact.save(update_fields=["content_json", "file_path", "status", "updated_at"])
        if job:
            job = succeed_job(job, expected_attempt=attempt, output={"artifact_id": artifact_id}).job
        scene = CanvasScene.objects.filter(artifact=artifact).order_by("-updated_at").first()
        emit_event(
            workspace=artifact.workspace,
            aggregate_type="artifact",
            aggregate_id=str(artifact.id),
            event_type="artifact.ready",
            payload={"artifact_id": str(artifact.id), "meeting_id": str(artifact.meeting_id), "kind": artifact.kind, "job_id": str(job.id) if job else None, "status": artifact.status, "canvas_scene": str(scene.id) if scene else None},
        )
        return content
    except ProviderCircuitOpen as exc:
        error = provider_unavailable_message("artifacts")
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        artifact.status = "failed"
        artifact.error_message = error
        artifact.save(update_fields=["status", "error_message", "updated_at"])
        if job:
            job = fail_job(job, error, expected_attempt=attempt, terminal=True).job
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
                "error": error,
            },
        )
        _retry_after_failure(self, job, exc, "artifacts")
    except Exception as exc:
        error = safe_error(exc)
        if job and not _attempt_current(job, attempt):
            return {"job_id": str(job.id), "status": job.status, "reason": "attempt_mismatch", "output": job.output}
        artifact.status = "failed"
        artifact.error_message = error
        artifact.save(update_fields=["status", "error_message", "updated_at"])
        if job:
            job = fail_job(job, error, expected_attempt=attempt, terminal=_is_nonretryable_error(exc)).job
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
                "error": error,
            },
        )
        _retry_after_failure(self, job, exc, "artifacts")
