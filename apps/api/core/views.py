"""Core API views and viewsets."""
from __future__ import annotations

from pathlib import Path
import uuid

from django.conf import settings
from django.contrib.admin.views.decorators import staff_member_required
from django.contrib.auth import login as django_login
from django.contrib.auth import logout as django_logout
from django.db import models, transaction
from django.http import FileResponse, Http404
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404, render
from django.utils import timezone
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes, throttle_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .agentic import AGENTIC_WORKFLOW_TYPES
from .models import ActionItem, ApprovalRequest, AudioChunk, CanvasScene, ContextChunk, GeneratedArtifact, JobRun, Meeting, MeetingCommand, MeetingDecision, MeetingSummary, MemoryProposal, OutboxEvent, ProviderCredential, ProviderHealth, ResearchResult, ResearchTask, ToolCall, TranscriptSegment, UploadedContext, WorkflowRun, Workspace, WorkspaceMembership
from .serializers import (
    ActionItemCompleteSerializer,
    ActionItemSerializer,
    ApprovalRequestSerializer,
    AudioChunkSerializer,
    AuthSessionSerializer,
    CanvasSceneSerializer,
    GeneratedArtifactSerializer,
    JobRunSerializer,
    LoginSerializer,
    MeetingCommandSerializer,
    MeetingDecisionSerializer,
    MeetingSerializer,
    MeetingSummarySerializer,
    MemoryProposalSerializer,
    OutboxEventSerializer,
    AiProviderSettingsSerializer,
    ProviderCredentialSerializer,
    ProviderHealthSerializer,
    ResearchResultSerializer,
    ResearchTaskSerializer,
    ToolCallSerializer,
    TranscriptSegmentSerializer,
    UploadedContextSerializer,
    WorkflowRunSerializer,
    WorkspaceSerializer,
)
from .middleware import finalize_idempotency
from .services import (
    create_action_item,
    create_meeting_decision,
    create_transcript_segment,
    emit_event,
    ingest_context,
    request_artifact,
    request_audio_transcription,
    request_agentic_workflow,
    request_llm_generation,
    request_meeting_command,
    request_research_search,
    request_summary_update,
    retrieve_context,
    serialize_approval_payload,
    serialize_memory_proposal_payload,
    store_audio_file,
    accessible_workspaces,
    complete_action_item,
    user_can_manage_workspace,
)
from .providers import OpenAIProvider
from .secrets import active_key_id, decrypt_secret, encrypt_secret, secret_fingerprint, secret_last4
from .status import build_status, check_database

ACTIVE_WORKSPACE_SESSION_KEY = "active_workspace_id"


class AuthBurstRateThrottle(AnonRateThrottle):
    """Throttle public auth attempts separately from normal anonymous browsing."""

    scope = "auth"


def owned_workspaces(request):
    return accessible_workspaces(request.user)


def get_owned_workspace_or_404(request, workspace_id):
    return get_object_or_404(owned_workspaces(request), id=workspace_id)


def set_active_workspace(request, workspace: Workspace) -> None:
    request.session[ACTIVE_WORKSPACE_SESSION_KEY] = str(workspace.id)
    request.session.modified = True


def get_active_workspace(request) -> Workspace | None:
    if not request.user.is_authenticated:
        return None
    header_workspace = request.headers.get("X-Workspace-Id")
    session_workspace = request.session.get(ACTIVE_WORKSPACE_SESSION_KEY)
    workspace_id = header_workspace or session_workspace
    workspace = None
    if workspace_id:
        workspace = owned_workspaces(request).filter(id=workspace_id).first()
    if workspace is None:
        workspace = owned_workspaces(request).first()
    if workspace is not None and str(workspace.id) != session_workspace:
        set_active_workspace(request, workspace)
    return workspace


def serialize_session(request):
    if not request.user.is_authenticated:
        return {"authenticated": False, "user": None, "active_workspace": None, "workspaces": []}
    workspaces = list(owned_workspaces(request))
    active_workspace = get_active_workspace(request)
    return AuthSessionSerializer(
        {
            "authenticated": True,
            "user": request.user,
            "active_workspace": active_workspace,
            "workspaces": workspaces,
        },
        context={"request": request},
    ).data


def owned_approvals(request):
    return ApprovalRequest.objects.filter(models.Q(workspace__owner=request.user) | models.Q(workspace__memberships__user=request.user)).distinct()


@api_view(["GET"])
@permission_classes([AllowAny])
def health(_request):
    database = check_database()
    db_ok = database["status"] == "ok"
    return Response(
        {
            "service": "meeting-ai-api",
            "status": "ok" if db_ok else "degraded",
            "dependencies": {"database": database["status"]},
        },
        status=status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE,
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def system_status(_request):
    payload = build_status()
    http_status = status.HTTP_503_SERVICE_UNAVAILABLE if payload["status"] == "down" else status.HTTP_200_OK
    return Response(payload, status=http_status)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def resolve_approval(request, approval_id):
    approval = get_object_or_404(owned_approvals(request).select_related("workspace", "meeting", "workflow"), id=approval_id)
    decision = str(request.data.get("decision") or "").strip()
    if decision not in {ApprovalRequest.Status.APPROVED, ApprovalRequest.Status.REJECTED}:
        raise ValidationError({"decision": "Decision must be approved or rejected."})
    if approval.status != ApprovalRequest.Status.PENDING:
        raise ValidationError({"approval": "Approval has already been resolved."})
    if approval.action_type.startswith("admin_") and not user_can_manage_workspace(request.user, approval.workspace):
        raise PermissionDenied("Only workspace owners and admins can approve admin-level agent actions.")
    reason = str(request.data.get("reason") or "").strip()[:1000]
    approval.status = decision
    approval.decision_reason = reason
    approval.resolved_by = request.user
    approval.resolved_at = timezone.now()
    approval.save(update_fields=["status", "decision_reason", "resolved_by", "resolved_at", "updated_at"])
    memory_updates = []
    for proposal in MemoryProposal.objects.filter(approval=approval):
        proposal.status = MemoryProposal.Status.APPROVED if decision == ApprovalRequest.Status.APPROVED else MemoryProposal.Status.REJECTED
        proposal.approved_at = approval.resolved_at if decision == ApprovalRequest.Status.APPROVED else None
        proposal.save(update_fields=["status", "approved_at", "updated_at"])
        memory_updates.append(serialize_memory_proposal_payload(proposal))
    if not ApprovalRequest.objects.filter(workflow=approval.workflow, status=ApprovalRequest.Status.PENDING).exists():
        approval.workflow.status = "succeeded"
        approval.workflow.metadata = {**approval.workflow.metadata, "approval_resolved": True}
        approval.workflow.save(update_fields=["status", "metadata", "updated_at"])
    emit_event(
        workspace=approval.workspace,
        aggregate_type="approval_request",
        aggregate_id=str(approval.id),
        event_type=f"approval.{decision}",
        payload={
            "meeting_id": str(approval.meeting_id),
            "workflow_run_id": str(approval.workflow_id),
            "approval_request": serialize_approval_payload(approval),
            "memory_proposals": memory_updates,
        },
    )
    return Response(ApprovalRequestSerializer(approval).data)


@api_view(["GET"])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf(request):
    return Response({"csrfToken": get_token(request)})


@api_view(["GET"])
@permission_classes([AllowAny])
def session(request):
    return Response(serialize_session(request))


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([AuthBurstRateThrottle])
@csrf_protect
def login_view(request):
    serializer = LoginSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    django_login(request, serializer.validated_data["user"])
    get_active_workspace(request)
    return Response(serialize_session(request))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    django_logout(request)
    return Response({"authenticated": False, "user": None, "active_workspace": None, "workspaces": []})


class WorkspaceScopedViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        if hasattr(qs.model, "workspace_id"):
            qs = qs.filter(models.Q(workspace__owner=self.request.user) | models.Q(workspace__memberships__user=self.request.user)).distinct()
            workspace_id = self.request.query_params.get("workspace")
            if workspace_id:
                workspace = get_owned_workspace_or_404(self.request, workspace_id)
                qs = qs.filter(workspace=workspace)
        return qs

    def require_active_workspace(self) -> Workspace:
        workspace = get_active_workspace(self.request)
        if workspace is None:
            raise ValidationError({"workspace": "Create or switch to a workspace first."})
        return workspace


class WorkspaceViewSet(viewsets.ModelViewSet):
    serializer_class = WorkspaceSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return owned_workspaces(self.request)

    def perform_create(self, serializer):
        workspace = serializer.save(owner=self.request.user)
        WorkspaceMembership.objects.get_or_create(
            workspace=workspace,
            user=self.request.user,
            defaults={"role": WorkspaceMembership.Role.OWNER},
        )
        if get_active_workspace(self.request) is None:
            set_active_workspace(self.request, workspace)

    @action(detail=True, methods=["post"])
    def switch(self, request, pk=None):
        workspace = self.get_object()
        set_active_workspace(request, workspace)
        return Response(serialize_session(request))

    @action(detail=True, methods=["get", "post", "delete"], url_path="ai-provider")
    def ai_provider(self, request, pk=None):
        workspace = self.get_object()
        if request.method != "GET" and not user_can_manage_workspace(request.user, workspace):
            raise PermissionDenied("Only workspace owners and admins can manage AI provider settings.")
        credential = ProviderCredential.objects.filter(workspace=workspace, provider=ProviderCredential.Provider.OPENAI).first()
        if request.method == "GET":
            return Response(
                {
                    "workspace": WorkspaceSerializer(workspace, context={"request": request}).data,
                    "provider": workspace.ai_provider,
                    "model": workspace.ai_model or settings.OPENAI_DEFAULT_MODEL,
                    "openai_enabled": settings.OPENAI_BYOK_ENABLED,
                    "model_choices": settings.OPENAI_MODEL_CHOICES,
                    "credential": ProviderCredentialSerializer(credential).data if credential else None,
                }
            )
        if request.method == "DELETE":
            if credential:
                credential.enabled = False
                credential.deleted_at = timezone.now()
                credential.save(update_fields=["enabled", "deleted_at", "updated_at"])
            workspace.ai_provider = Workspace.AiProvider.LOCAL
            workspace.save(update_fields=["ai_provider", "updated_at"])
            return Response({"provider": workspace.ai_provider, "credential": None})

        serializer = AiProviderSettingsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        provider = serializer.validated_data["provider"]
        model = serializer.validated_data.get("model") or settings.OPENAI_DEFAULT_MODEL
        workspace.ai_provider = provider
        workspace.ai_model = model if provider == Workspace.AiProvider.OPENAI else ""
        workspace.save(update_fields=["ai_provider", "ai_model", "updated_at"])
        api_key = serializer.validated_data.get("api_key")
        if provider == Workspace.AiProvider.OPENAI:
            if not settings.OPENAI_BYOK_ENABLED:
                raise ValidationError({"provider": "OpenAI BYOK is disabled by admin."})
            if credential is None:
                credential = ProviderCredential(workspace=workspace, provider=ProviderCredential.Provider.OPENAI, created_by=request.user)
            credential.model = model
            credential.enabled = serializer.validated_data.get("enabled", True)
            credential.allowed_capabilities = serializer.validated_data.get("allowed_capabilities") or ["summary"]
            credential.deleted_at = None
            if api_key:
                credential.encrypted_secret = encrypt_secret(api_key)
                credential.secret_key_id = active_key_id()
                credential.secret_fingerprint = secret_fingerprint(api_key)
                credential.secret_last4 = secret_last4(api_key)
                credential.last_validation_status = "untested"
                credential.last_error_code = ""
            elif not credential.encrypted_secret:
                raise ValidationError({"api_key": "API key is required the first time OpenAI is configured."})
            credential.save()
        return Response(
            {
                "workspace": WorkspaceSerializer(workspace, context={"request": request}).data,
                "provider": workspace.ai_provider,
                "model": workspace.ai_model or settings.OPENAI_DEFAULT_MODEL,
                "openai_enabled": settings.OPENAI_BYOK_ENABLED,
                "model_choices": settings.OPENAI_MODEL_CHOICES,
                "credential": ProviderCredentialSerializer(credential).data if credential else None,
            }
        )

    @action(detail=True, methods=["post"], url_path="ai-provider/test")
    def test_ai_provider(self, request, pk=None):
        workspace = self.get_object()
        credential = get_object_or_404(ProviderCredential.objects.filter(workspace=workspace, provider=ProviderCredential.Provider.OPENAI, enabled=True, deleted_at__isnull=True))
        try:
            result = OpenAIProvider(api_key=decrypt_secret(credential.encrypted_secret), model=credential.model or workspace.ai_model or settings.OPENAI_DEFAULT_MODEL).test_connection()
        except Exception as exc:
            result = None
            error = str(exc)
        else:
            error = result.error
        credential.last_validated_at = timezone.now()
        credential.last_validation_status = "ok" if result and result.ok else "failed"
        credential.last_error_code = "" if result and result.ok else error[:120]
        credential.save(update_fields=["last_validated_at", "last_validation_status", "last_error_code", "updated_at"])
        if not result or not result.ok:
            return Response({"ok": False, "error": credential.last_error_code, "credential": ProviderCredentialSerializer(credential).data}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"ok": True, "credential": ProviderCredentialSerializer(credential).data})


def meeting_outbox_queryset(meeting: Meeting, artifact_ids: list[str] | None = None):
    if artifact_ids is None:
        artifact_ids = [str(artifact_id) for artifact_id in GeneratedArtifact.objects.filter(workspace=meeting.workspace, meeting=meeting).values_list("id", flat=True)]
    scope = (
        models.Q(meeting=meeting)
        | models.Q(aggregate_type="meeting", aggregate_id=str(meeting.id))
        | models.Q(payload__meeting_id=str(meeting.id))
    )
    if artifact_ids:
        scope |= models.Q(aggregate_type="artifact", aggregate_id__in=artifact_ids)
    return OutboxEvent.objects.filter(workspace=meeting.workspace).filter(scope).distinct().order_by("created_at", "id")


def event_cursor_payload(event: OutboxEvent | None) -> dict[str, str | None]:
    return {
        "latest_event_id": str(event.id) if event else None,
        "latest_event_created_at": event.created_at.isoformat() if event and event.created_at else None,
    }


class MeetingViewSet(WorkspaceScopedViewSet):
    queryset = Meeting.objects.select_related("workspace").order_by("-created_at")
    serializer_class = MeetingSerializer

    def perform_create(self, serializer):
        serializer.save(workspace=self.require_active_workspace())

    def require_meeting_active_workspace(self, request, meeting: Meeting) -> None:
        workspace = get_active_workspace(request)
        if workspace is None:
            raise ValidationError({"workspace": "Create or switch to a workspace first."})
        if meeting.workspace_id != workspace.id:
            raise PermissionDenied("Meeting is not in the active workspace.")

    @action(detail=True, methods=["post"])
    def end(self, _request, pk=None):
        meeting = self.get_object()
        if meeting.status != Meeting.Status.ENDED:
            meeting.status = Meeting.Status.ENDED
            meeting.ended_at = timezone.now()
            meeting.save(update_fields=["status", "ended_at", "updated_at"])
            emit_event(
                workspace=meeting.workspace,
                aggregate_type="meeting",
                aggregate_id=str(meeting.id),
                event_type="meeting.ended",
                payload={"meeting_id": str(meeting.id), "status": meeting.status, "ended_at": meeting.ended_at.isoformat()},
            )
        return Response(self.get_serializer(meeting).data)

    @action(detail=True, methods=["get"])
    def snapshot(self, request, pk=None):
        meeting = self.get_object()
        segments = TranscriptSegment.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("start_ms", "created_at")[:500]
        artifact_ids = [str(artifact_id) for artifact_id in GeneratedArtifact.objects.filter(workspace=meeting.workspace, meeting=meeting).values_list("id", flat=True)]
        artifacts = list(GeneratedArtifact.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:50])
        jobs = JobRun.objects.filter(workspace=meeting.workspace, input__meeting_id=str(meeting.id)).order_by("-created_at")[:100]
        decisions = MeetingDecision.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:100]
        action_items = ActionItem.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("status", "due_at", "-created_at")[:100]
        summary = MeetingSummary.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-revision", "-created_at").first()
        commands = MeetingCommand.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:100]
        context_uploads = UploadedContext.objects.filter(workspace=meeting.workspace, status="ready").order_by("-created_at")[:50]
        replay_limit = 500
        events_qs = meeting_outbox_queryset(meeting, artifact_ids)
        latest_current = events_qs.last()
        replay_status = "complete"
        replay_reason = ""
        has_more_events = False
        cursor_value = request.query_params.get("last_event_id")
        cursor = None
        if cursor_value:
            try:
                cursor_uuid = uuid.UUID(str(cursor_value))
            except (TypeError, ValueError, AttributeError):
                replay_status = "cursor_unknown"
                replay_reason = "last_event_id is not a valid UUID"
            else:
                cursor = events_qs.filter(id=cursor_uuid).first()
                if cursor is None:
                    replay_status = "cursor_unknown"
                    replay_reason = "last_event_id is not in this meeting replay scope"
        if replay_status == "cursor_unknown":
            events = []
            cursor_event = latest_current
        else:
            replay_qs = events_qs
            if cursor is not None:
                replay_qs = replay_qs.filter(models.Q(created_at__gt=cursor.created_at) | models.Q(created_at=cursor.created_at, id__gt=cursor.id))
            replay_items = list(replay_qs[: replay_limit + 1])
            has_more_events = len(replay_items) > replay_limit
            events = replay_items[:replay_limit]
            if has_more_events:
                replay_status = "truncated"
            cursor_event = events[-1] if events else latest_current
        research_tasks = ResearchTask.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:100]
        research_results = ResearchResult.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("created_at")[:200]
        workflow_runs = list(WorkflowRun.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:100])
        workflow_ids = [workflow.id for workflow in workflow_runs]
        tool_calls = ToolCall.objects.filter(workspace=meeting.workspace, meeting=meeting, workflow_id__in=workflow_ids).order_by("-created_at")[:300]
        approval_requests = ApprovalRequest.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:100]
        memory_proposals = MemoryProposal.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:100]
        agent_activity = []
        simulation_outputs = []
        for workflow in workflow_runs:
            for item in workflow.metadata.get("agent_activity", []):
                agent_activity.append({**item, "workflow": str(workflow.id), "workflow_type": workflow.workflow_type})
            for item in workflow.metadata.get("simulation_outputs", []):
                simulation_outputs.append({**item, "workflow": str(workflow.id), "workflow_type": workflow.workflow_type})
        return Response(
            {
                "meeting": self.get_serializer(meeting).data,
                "segments": TranscriptSegmentSerializer(segments, many=True).data,
                "artifacts": GeneratedArtifactSerializer(artifacts, many=True).data,
                "jobs": JobRunSerializer(jobs, many=True).data,
                "decisions": MeetingDecisionSerializer(decisions, many=True).data,
                "action_items": ActionItemSerializer(action_items, many=True).data,
                "summary": MeetingSummarySerializer(summary).data if summary else None,
                "commands": MeetingCommandSerializer(commands, many=True).data,
                "context_uploads": UploadedContextSerializer(context_uploads, many=True).data,
                "research_tasks": ResearchTaskSerializer(research_tasks, many=True).data,
                "research_results": ResearchResultSerializer(research_results, many=True).data,
                "workflow_runs": WorkflowRunSerializer(workflow_runs, many=True).data,
                "tool_calls": ToolCallSerializer(tool_calls, many=True).data,
                "approval_requests": ApprovalRequestSerializer(approval_requests, many=True).data,
                "memory_proposals": MemoryProposalSerializer(memory_proposals, many=True).data,
                "agent_activity": agent_activity,
                "simulation_outputs": simulation_outputs,
                "events": OutboxEventSerializer(events, many=True).data,
                "replay_status": replay_status,
                "replay_reason": replay_reason,
                **event_cursor_payload(cursor_event),
                "replay_limit": replay_limit,
                "has_more_events": has_more_events,
            }
        )

    @action(detail=True, methods=["post"], url_path="agentic-workflows")
    def agentic_workflows(self, request, pk=None):
        meeting = self.get_object()
        self.require_meeting_active_workspace(request, meeting)
        workflow_type = str(request.data.get("workflow_type") or "").strip()
        if workflow_type not in AGENTIC_WORKFLOW_TYPES:
            raise ValidationError({"workflow_type": f"Must be one of: {', '.join(sorted(AGENTIC_WORKFLOW_TYPES))}."})
        prompt = str(request.data.get("prompt") or "").strip()
        if not prompt:
            raise ValidationError({"prompt": "Prompt is required."})
        if len(prompt) > settings.AGENTIC_WORKFLOW_PROMPT_MAX_CHARS:
            raise ValidationError({"prompt": "Prompt is too long."})
        options = request.data.get("options") or {}
        if not isinstance(options, dict):
            raise ValidationError({"options": "Options must be an object."})
        with transaction.atomic():
            workflow = request_agentic_workflow(workspace=meeting.workspace, meeting=meeting, workflow_type=workflow_type, prompt=prompt, options=options)
            body = WorkflowRunSerializer(workflow, context={"request": request}).data
            finalize_idempotency(request, status.HTTP_202_ACCEPTED, body)
        return Response(body, status=status.HTTP_202_ACCEPTED)

    @action(detail=True, methods=["get"], url_path="canvas-scene")
    def canvas_scene(self, request, pk=None):
        meeting = self.get_object()
        workspace = get_active_workspace(request)
        if workspace is None:
            raise ValidationError({"workspace": "Create or switch to a workspace first."})
        if meeting.workspace_id != workspace.id:
            raise PermissionDenied("Meeting is not in the active workspace.")
        scene = CanvasScene.objects.filter(workspace=workspace, meeting=meeting).order_by("-updated_at").first()
        if scene is None:
            scene = CanvasScene.objects.create(
                workspace=workspace,
                meeting=meeting,
                source_type=CanvasScene.SourceType.MANUAL,
                scene_json={},
                status=CanvasScene.Status.READY,
            )
        return Response(CanvasSceneSerializer(scene).data)

    @action(detail=True, methods=["get"], url_path=r"agentic-workflows/(?P<workflow_id>[^/.]+)")
    def agentic_workflow_detail(self, _request, pk=None, workflow_id=None):
        meeting = self.get_object()
        workflow = get_object_or_404(WorkflowRun.objects.filter(workspace=meeting.workspace, meeting=meeting), id=workflow_id)
        tool_calls = ToolCall.objects.filter(workspace=meeting.workspace, meeting=meeting, workflow=workflow).order_by("created_at")
        approvals = ApprovalRequest.objects.filter(workspace=meeting.workspace, meeting=meeting, workflow=workflow).order_by("-created_at")
        memories = MemoryProposal.objects.filter(workspace=meeting.workspace, meeting=meeting, workflow=workflow).order_by("-created_at")
        return Response(
            {
                "workflow": WorkflowRunSerializer(workflow).data,
                "tool_calls": ToolCallSerializer(tool_calls, many=True).data,
                "approval_requests": ApprovalRequestSerializer(approvals, many=True).data,
                "memory_proposals": MemoryProposalSerializer(memories, many=True).data,
                "agent_activity": workflow.metadata.get("agent_activity", []),
                "simulation_outputs": workflow.metadata.get("simulation_outputs", []),
            }
        )

    @action(detail=True, methods=["post"])
    def commands(self, request, pk=None):
        meeting = self.get_object()
        self.require_meeting_active_workspace(request, meeting)
        command_text = str(request.data.get("command_text") or request.data.get("text") or "").strip()
        if not command_text:
            raise ValidationError({"command_text": "Command text is required."})
        if len(command_text) > settings.COMMAND_TEXT_MAX_CHARS:
            raise ValidationError({"command_text": "Command text is too long."})
        segment = None
        segment_id = request.data.get("transcript_segment")
        if segment_id:
            segment = get_object_or_404(TranscriptSegment.objects.filter(workspace=meeting.workspace, meeting=meeting), id=segment_id)
        source = str(request.data.get("source") or "typed").strip()[:30] or "typed"
        with transaction.atomic():
            command = request_meeting_command(workspace=meeting.workspace, meeting=meeting, command_text=command_text, transcript_segment=segment, source=source)
            body = MeetingCommandSerializer(command, context={"request": request}).data
            finalize_idempotency(request, status.HTTP_202_ACCEPTED, body)
        return Response(body, status=status.HTTP_202_ACCEPTED)

    @action(detail=True, methods=["post"])
    def summary(self, _request, pk=None):
        meeting = self.get_object()
        summary = request_summary_update(workspace=meeting.workspace, meeting=meeting, trigger="manual_refresh", source=MeetingSummary.Source.MANUAL)
        return Response(MeetingSummarySerializer(summary).data, status=status.HTTP_202_ACCEPTED)

    @action(detail=True, methods=["post"])
    def generate(self, request, pk=None):
        meeting = self.get_object()
        self.require_meeting_active_workspace(request, meeting)
        prompt = str(request.data.get("prompt", "")).strip()
        if not prompt:
            raise ValidationError({"prompt": "Prompt is required."})
        purpose = str(request.data.get("purpose", "generate")).strip() or "generate"
        with transaction.atomic():
            job = request_llm_generation(workspace=meeting.workspace, meeting=meeting, prompt=prompt, purpose=purpose)
            body = JobRunSerializer(job, context={"request": request}).data
            finalize_idempotency(request, status.HTTP_202_ACCEPTED, body)
        return Response(body, status=status.HTTP_202_ACCEPTED)

    @action(detail=True, methods=["post"])
    def research(self, request, pk=None):
        meeting = self.get_object()
        self.require_meeting_active_workspace(request, meeting)
        query = str(request.data.get("query", "")).strip()
        if not query:
            raise ValidationError({"query": "Query is required."})
        try:
            max_results = int(request.data.get("max_results", settings.SEARXNG_MAX_RESULTS))
        except (TypeError, ValueError):
            raise ValidationError({"max_results": "Must be an integer."})
        max_results = max(1, min(max_results, 10))
        with transaction.atomic():
            job = request_research_search(workspace=meeting.workspace, meeting=meeting, query=query, max_results=max_results)
            body = JobRunSerializer(job, context={"request": request}).data
            finalize_idempotency(request, status.HTTP_202_ACCEPTED, body)
        return Response(body, status=status.HTTP_202_ACCEPTED)


class CanvasSceneViewSet(WorkspaceScopedViewSet):
    queryset = CanvasScene.objects.select_related("workspace", "meeting", "artifact").order_by("-updated_at")
    serializer_class = CanvasSceneSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        meeting_id = self.request.query_params.get("meeting")
        if meeting_id:
            qs = qs.filter(meeting_id=meeting_id)
        return qs

    def partial_update(self, request, pk=None):
        workspace = self.require_active_workspace()
        with transaction.atomic():
            scene = get_object_or_404(
                CanvasScene.objects.select_related("workspace", "meeting", "artifact").select_for_update(of=("self",)),
                pk=pk,
                workspace=workspace,
            )
            if scene.workspace_id != workspace.id or scene.meeting.workspace_id != workspace.id:
                raise PermissionDenied("Canvas scene is not in the active workspace.")
            if "version" not in request.data:
                raise ValidationError({"version": "Current scene version is required."})
            try:
                client_version = int(request.data.get("version"))
            except (TypeError, ValueError):
                raise ValidationError({"version": "Current scene version must be an integer."})
            if client_version != scene.version:
                latest = CanvasSceneSerializer(scene).data
                latest["status"] = CanvasScene.Status.CONFLICT
                return Response(
                    {
                        "detail": "Canvas scene has changed on the server.",
                        "status": CanvasScene.Status.CONFLICT,
                        "scene": latest,
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            updates = {}
            if "scene_json" in request.data:
                scene_json = request.data.get("scene_json")
                if not isinstance(scene_json, dict):
                    raise ValidationError({"scene_json": "Scene JSON must be an object."})
                updates["scene_json"] = scene_json
            if "source_type" in request.data:
                source_type = str(request.data.get("source_type") or "").strip()
                valid_sources = {choice for choice, _label in CanvasScene.SourceType.choices}
                if source_type not in valid_sources:
                    raise ValidationError({"source_type": "Unsupported canvas source type."})
                updates["source_type"] = source_type
            if "source_text" in request.data:
                updates["source_text"] = str(request.data.get("source_text") or "")
            if "artifact" in request.data:
                artifact_id = request.data.get("artifact")
                if artifact_id in (None, ""):
                    updates["artifact"] = None
                else:
                    artifact = get_object_or_404(
                        GeneratedArtifact.objects.filter(workspace=workspace, meeting=scene.meeting),
                        id=artifact_id,
                    )
                    updates["artifact"] = artifact
                    updates.setdefault("source_type", CanvasScene.SourceType.ARTIFACT)
            for field, value in updates.items():
                setattr(scene, field, value)
            scene.version += 1
            scene.status = CanvasScene.Status.READY
            scene.last_error = ""
            scene.save(update_fields=[*updates.keys(), "version", "status", "last_error", "updated_at"])
        return Response(CanvasSceneSerializer(scene).data)


class TranscriptSegmentViewSet(WorkspaceScopedViewSet):
    queryset = TranscriptSegment.objects.select_related("workspace", "meeting").order_by("start_ms", "created_at")
    serializer_class = TranscriptSegmentSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            workspace = self.require_active_workspace()
            meeting = serializer.validated_data["meeting"]
            if meeting.workspace_id != workspace.id:
                raise PermissionDenied("Meeting is not in the active workspace.")
            if meeting.status == Meeting.Status.ENDED:
                raise ValidationError({"meeting": "Cannot add transcript segments to an ended meeting."})
            segment = create_transcript_segment(workspace=workspace, **serializer.validated_data)
            body = self.get_serializer(segment).data
            finalize_idempotency(request, status.HTTP_201_CREATED, body)
        headers = self.get_success_headers(body)
        return Response(body, status=status.HTTP_201_CREATED, headers=headers)


class UploadedContextViewSet(WorkspaceScopedViewSet):
    queryset = UploadedContext.objects.select_related("workspace").order_by("-created_at")
    serializer_class = UploadedContextSerializer

    def perform_create(self, serializer):
        upload = serializer.save(workspace=self.require_active_workspace(), status="queued")
        ingest_context(upload)

    @action(detail=False, methods=["get"])
    def search(self, request):
        query = str(request.query_params.get("q", "") or "").strip()
        if not query:
            return Response({"detail": "q required"}, status=400)
        if len(query) < 2:
            return Response({"detail": "q must be at least 2 characters"}, status=400)
        workspace_id = request.query_params.get("workspace")
        workspace = get_owned_workspace_or_404(request, workspace_id) if workspace_id else self.require_active_workspace()
        limit_value = request.query_params.get("limit")
        try:
            limit = int(limit_value) if limit_value else 5
        except (TypeError, ValueError):
            raise ValidationError({"limit": "Limit must be an integer."})
        if limit <= 0:
            raise ValidationError({"limit": "Limit must be greater than 0."})
        source_types_value = str(request.query_params.get("source_types", "") or "").strip()
        source_types = [item.strip() for item in source_types_value.split(",") if item.strip()] or None
        valid_source_types = {choice for choice, _label in ContextChunk.SourceType.choices}
        if source_types and any(item not in valid_source_types for item in source_types):
            raise ValidationError({"source_types": f"Must be comma-separated values from: {', '.join(sorted(valid_source_types))}."})
        meeting_id = request.query_params.get("meeting_id") or None
        return Response({"query": query, "results": retrieve_context(workspace, query, limit=limit, meeting_id=meeting_id, source_types=source_types)})


class AudioChunkViewSet(WorkspaceScopedViewSet):
    queryset = AudioChunk.objects.select_related("workspace", "meeting").order_by("-created_at")
    serializer_class = AudioChunkSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        chunk = None
        try:
            with transaction.atomic():
                workspace = self.require_active_workspace()
                meeting = serializer.validated_data["meeting"]
                if meeting.workspace_id != workspace.id:
                    raise PermissionDenied("Meeting is not in the active workspace.")
                if meeting.status == Meeting.Status.ENDED:
                    raise ValidationError({"meeting": "Cannot add audio chunks to an ended meeting."})
                file_obj = serializer.validated_data["file"]
                if file_obj.size > settings.AUDIO_CHUNK_MAX_BYTES:
                    raise ValidationError({"file": "Audio chunk is too large."})
                chunk = store_audio_file(
                    workspace=workspace,
                    meeting=meeting,
                    file_obj=file_obj,
                    start_ms=serializer.validated_data.get("start_ms", 0),
                    end_ms=serializer.validated_data.get("end_ms", 0),
                )
                request_audio_transcription(chunk)
                body = self.get_serializer(chunk).data
                finalize_idempotency(request, status.HTTP_201_CREATED, body)
        except Exception:
            if chunk is not None and chunk.storage_path:
                try:
                    Path(chunk.storage_path).unlink(missing_ok=True)
                except OSError:
                    pass
            raise
        headers = self.get_success_headers(body)
        return Response(body, status=status.HTTP_201_CREATED, headers=headers)


class MeetingDecisionViewSet(WorkspaceScopedViewSet):
    queryset = MeetingDecision.objects.select_related("workspace", "meeting", "transcript_segment").order_by("-created_at")
    serializer_class = MeetingDecisionSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        meeting_id = self.request.query_params.get("meeting")
        if meeting_id:
            qs = qs.filter(meeting_id=meeting_id)
        return qs

    def perform_create(self, serializer):
        workspace = self.require_active_workspace()
        meeting = serializer.validated_data["meeting"]
        segment = serializer.validated_data.get("transcript_segment")
        if meeting.workspace_id != workspace.id:
            raise PermissionDenied("Meeting is not in the active workspace.")
        if segment and (segment.workspace_id != workspace.id or segment.meeting_id != meeting.id):
            raise PermissionDenied("Transcript segment is not in the active meeting.")
        serializer.instance = create_meeting_decision(workspace=workspace, **serializer.validated_data)


class ActionItemViewSet(WorkspaceScopedViewSet):
    queryset = ActionItem.objects.select_related("workspace", "meeting", "transcript_segment").order_by("status", "due_at", "-created_at")
    serializer_class = ActionItemSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        meeting_id = self.request.query_params.get("meeting")
        if meeting_id:
            qs = qs.filter(meeting_id=meeting_id)
        return qs

    def perform_create(self, serializer):
        workspace = self.require_active_workspace()
        meeting = serializer.validated_data["meeting"]
        segment = serializer.validated_data.get("transcript_segment")
        if meeting.workspace_id != workspace.id:
            raise PermissionDenied("Meeting is not in the active workspace.")
        if segment and (segment.workspace_id != workspace.id or segment.meeting_id != meeting.id):
            raise PermissionDenied("Transcript segment is not in the active meeting.")
        serializer.instance = create_action_item(workspace=workspace, **serializer.validated_data)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        item = self.get_object()
        serializer = ActionItemCompleteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = complete_action_item(
            action_item=item,
            status=serializer.validated_data["status"],
            completion_notes=serializer.validated_data.get("completion_notes"),
        )
        return Response(ActionItemSerializer(item, context={"request": request}).data)


class GeneratedArtifactViewSet(WorkspaceScopedViewSet):
    queryset = GeneratedArtifact.objects.select_related("workspace", "meeting").order_by("-created_at")
    serializer_class = GeneratedArtifactSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        meeting_id = self.request.query_params.get("meeting")
        if meeting_id:
            qs = qs.filter(meeting_id=meeting_id)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            workspace = self.require_active_workspace()
            meeting = serializer.validated_data["meeting"]
            if meeting.workspace_id != workspace.id:
                raise PermissionDenied("Meeting is not in the active workspace.")
            artifact = serializer.save(workspace=workspace, status="queued")
            request_artifact(artifact)
            body = self.get_serializer(artifact).data
            finalize_idempotency(request, status.HTTP_201_CREATED, body)
        headers = self.get_success_headers(body)
        return Response(body, status=status.HTTP_201_CREATED, headers=headers)

    @action(detail=True, methods=["get"])
    def download(self, _request, pk=None):
        artifact = self.get_object()
        if artifact.kind != GeneratedArtifact.Kind.PPTX or artifact.status != "ready" or not artifact.file_path:
            raise Http404("Artifact file not available.")
        media_root = settings.MEDIA_ROOT.resolve()
        target = Path(artifact.file_path)
        if not target.is_absolute():
            target = media_root / target
        target = target.resolve()
        try:
            target.relative_to(media_root)
        except ValueError:
            raise Http404("Artifact file not available.")
        if not target.exists() or not target.is_file():
            raise Http404("Artifact file not available.")
        filename = _safe_download_filename(artifact.title, ".pptx")
        return FileResponse(
            open(target, "rb"),
            as_attachment=True,
            filename=filename,
            content_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
        )


class MeetingCommandViewSet(WorkspaceScopedViewSet):
    queryset = MeetingCommand.objects.select_related("workspace", "meeting", "job").order_by("-created_at")
    serializer_class = MeetingCommandSerializer
    http_method_names = ["get", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        meeting_id = self.request.query_params.get("meeting")
        if meeting_id:
            qs = qs.filter(meeting_id=meeting_id)
        return qs


class JobRunViewSet(WorkspaceScopedViewSet):
    queryset = JobRun.objects.select_related("workspace").order_by("-created_at")
    serializer_class = JobRunSerializer
    http_method_names = ["get", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        meeting_id = self.request.query_params.get("meeting")
        if meeting_id:
            qs = qs.filter(input__meeting_id=str(meeting_id))
        return qs


class ProviderHealthViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ProviderHealth.objects.order_by("provider")
    serializer_class = ProviderHealthSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        if self.request.user.is_staff or self.request.user.is_superuser:
            return qs
        return qs.exclude(provider__contains=":")


def _safe_download_filename(title: str, extension: str) -> str:
    safe = "".join(char.lower() if char.isalnum() else "-" for char in title).strip("-")
    safe = "-".join(part for part in safe.split("-") if part)[:80] or "artifact"
    return f"{safe}{extension}"


# ── Monitoring dashboard ────────────────────────────────────────────
@api_view(["GET"])
@permission_classes([IsAdminUser])
def monitoring_api(request):
    """Admin-only JSON monitoring endpoint."""
    return Response(build_status(), status=status.HTTP_200_OK)


@staff_member_required
def monitoring_view(request):
    """HTML monitoring dashboard at /admin/monitoring/."""
    return render(request, "admin/monitoring.html", {"data": build_status()})
