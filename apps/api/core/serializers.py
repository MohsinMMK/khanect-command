"""DRF serializers."""
from __future__ import annotations

from django.contrib.auth import authenticate, get_user_model
from django.utils import timezone
from rest_framework import serializers

from .models import (
    ActionItem,
    ApprovalRequest,
    AudioChunk,
    CanvasScene,
    GeneratedArtifact,
    JobRun,
    Meeting,
    MeetingCommand,
    MeetingDecision,
    MeetingSummary,
    MemoryProposal,
    OutboxEvent,
    ProviderCredential,
    ProviderHealth,
    ResearchResult,
    ResearchTask,
    ToolCall,
    TranscriptSegment,
    UploadedContext,
    Workspace,
    WorkspaceMembership,
    WorkflowRun,
)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ["id", "username", "email"]
        read_only_fields = fields


class WorkspaceSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()

    class Meta:
        model = Workspace
        fields = ["id", "name", "slug", "ai_provider", "ai_model", "role", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_role(self, obj) -> str:
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return ""
        if obj.owner_id == request.user.id:
            return WorkspaceMembership.Role.OWNER
        membership = obj.memberships.filter(user=request.user).first()
        return membership.role if membership else ""


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        request = self.context.get("request")
        user = authenticate(request=request, username=attrs["username"], password=attrs["password"])
        if user is None:
            raise serializers.ValidationError("Invalid username or password.")
        attrs["user"] = user
        return attrs


class AuthSessionSerializer(serializers.Serializer):
    authenticated = serializers.BooleanField()
    user = UserSerializer(required=False, allow_null=True)
    active_workspace = WorkspaceSerializer(required=False, allow_null=True)
    workspaces = WorkspaceSerializer(many=True, required=False)


class MeetingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Meeting
        fields = ["id", "workspace", "title", "status", "started_at", "ended_at", "created_at", "updated_at"]
        read_only_fields = ["id", "workspace", "started_at", "ended_at", "created_at", "updated_at"]


class TranscriptSegmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = TranscriptSegment
        fields = [
            "id",
            "workspace",
            "meeting",
            "speaker",
            "text",
            "source",
            "start_ms",
            "end_ms",
            "confidence",
            "revision",
            "created_at",
        ]
        read_only_fields = ["id", "workspace", "revision", "created_at"]


class UploadedContextSerializer(serializers.ModelSerializer):
    class Meta:
        model = UploadedContext
        fields = ["id", "workspace", "name", "mime_type", "content", "status", "brief_status", "pre_meeting_brief", "created_at"]
        read_only_fields = ["id", "workspace", "status", "brief_status", "pre_meeting_brief", "created_at"]


class AudioChunkSerializer(serializers.ModelSerializer):
    file = serializers.FileField(write_only=True, required=True)

    class Meta:
        model = AudioChunk
        fields = [
            "id",
            "workspace",
            "meeting",
            "file",
            "storage_path",
            "start_ms",
            "end_ms",
            "status",
            "attempts",
            "last_error",
            "created_at",
        ]
        read_only_fields = ["id", "workspace", "storage_path", "status", "attempts", "last_error", "created_at"]


class GeneratedArtifactSerializer(serializers.ModelSerializer):
    download_url = serializers.SerializerMethodField()
    has_file = serializers.SerializerMethodField()
    canvas_scene = serializers.SerializerMethodField()

    class Meta:
        model = GeneratedArtifact
        fields = ["id", "workspace", "meeting", "kind", "title", "status", "content_json", "file_path", "has_file", "download_url", "canvas_scene", "error_message", "created_at"]
        read_only_fields = ["id", "workspace", "status", "content_json", "file_path", "has_file", "download_url", "canvas_scene", "error_message", "created_at"]

    def get_has_file(self, obj) -> bool:
        return bool(obj.file_path)

    def get_download_url(self, obj) -> str:
        if not obj.file_path:
            return ""
        return f"/api/artifacts/{obj.id}/download/"

    def get_canvas_scene(self, obj) -> str | None:
        scene = obj.canvas_scenes.order_by("-updated_at").first()
        return str(scene.id) if scene else None

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["file_path"] = ""
        return data


class CanvasSceneSerializer(serializers.ModelSerializer):
    class Meta:
        model = CanvasScene
        fields = [
            "id",
            "workspace",
            "meeting",
            "artifact",
            "source_type",
            "source_text",
            "scene_json",
            "version",
            "status",
            "last_error",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "workspace", "meeting", "created_at", "updated_at"]


class ResearchResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResearchResult
        fields = ["id", "workspace", "meeting", "task", "title", "url", "snippet", "source", "score", "published_at", "metadata", "created_at"]
        read_only_fields = fields


class ResearchTaskSerializer(serializers.ModelSerializer):
    results = ResearchResultSerializer(many=True, read_only=True)

    class Meta:
        model = ResearchTask
        fields = ["id", "workspace", "meeting", "job", "query", "trigger_source", "status", "summary", "error_message", "metadata", "results", "created_at", "updated_at"]
        read_only_fields = fields


class WorkflowRunSerializer(serializers.ModelSerializer):
    class Meta:
        model = WorkflowRun
        fields = ["id", "workspace", "meeting", "job", "workflow_type", "status", "metadata", "created_at", "updated_at"]
        read_only_fields = fields


class ToolCallSerializer(serializers.ModelSerializer):
    class Meta:
        model = ToolCall
        fields = ["id", "workspace", "meeting", "workflow", "job", "tool_name", "status", "input", "output", "error_message", "created_at", "updated_at"]
        read_only_fields = fields


class ApprovalRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = ApprovalRequest
        fields = [
            "id",
            "workspace",
            "meeting",
            "workflow",
            "job",
            "action_type",
            "title",
            "status",
            "payload",
            "decision_reason",
            "resolved_by",
            "resolved_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class MemoryProposalSerializer(serializers.ModelSerializer):
    class Meta:
        model = MemoryProposal
        fields = [
            "id",
            "workspace",
            "meeting",
            "workflow",
            "approval",
            "fact",
            "source",
            "scope",
            "sensitivity",
            "confidence",
            "status",
            "expires_at",
            "approved_at",
            "metadata",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class MeetingDecisionSerializer(serializers.ModelSerializer):
    class Meta:
        model = MeetingDecision
        fields = [
            "id",
            "workspace",
            "meeting",
            "transcript_segment",
            "title",
            "description",
            "status",
            "source",
            "decided_by",
            "decided_at",
            "confidence",
            "metadata",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "workspace", "source", "confidence", "metadata", "created_at", "updated_at"]


class ActionItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ActionItem
        fields = [
            "id",
            "workspace",
            "meeting",
            "transcript_segment",
            "title",
            "description",
            "status",
            "source",
            "owner_label",
            "due_at",
            "completed_at",
            "confidence",
            "metadata",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "workspace", "source", "confidence", "metadata", "created_at", "updated_at"]


class ActionItemCompleteSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=ActionItem.Status.choices)
    completion_notes = serializers.CharField(required=False, allow_blank=True, max_length=2000)

    def validate_status(self, value: str) -> str:
        if value != ActionItem.Status.DONE:
            raise serializers.ValidationError("Only 'done' is allowed for this endpoint.")
        return value


class MeetingCommandSerializer(serializers.ModelSerializer):
    class Meta:
        model = MeetingCommand
        fields = [
            "id",
            "workspace",
            "meeting",
            "job",
            "transcript_segment",
            "source",
            "command_text",
            "command_type",
            "status",
            "result",
            "result_text",
            "error_message",
            "metadata",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "workspace", "job", "source", "command_type", "status", "result", "result_text", "error_message", "metadata", "created_at", "updated_at"]


class MeetingSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = MeetingSummary
        fields = [
            "id",
            "workspace",
            "meeting",
            "job",
            "status",
            "source",
            "revision",
            "summary_text",
            "key_points",
            "open_questions",
            "context_refs",
            "transcript_segment_count",
            "from_segment",
            "to_segment",
            "model_name",
            "error_message",
            "metadata",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class JobRunSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobRun
        fields = ["id", "workspace", "job_type", "status", "provider", "attempts", "max_attempts", "input", "output", "last_error", "created_at", "updated_at"]
        read_only_fields = fields


class ProviderCredentialSerializer(serializers.ModelSerializer):
    api_key = serializers.CharField(write_only=True, required=False, allow_blank=False, trim_whitespace=True)
    configured = serializers.SerializerMethodField()

    class Meta:
        model = ProviderCredential
        fields = [
            "id",
            "workspace",
            "provider",
            "configured",
            "secret_fingerprint",
            "secret_last4",
            "model",
            "enabled",
            "allowed_capabilities",
            "last_validated_at",
            "last_validation_status",
            "last_error_code",
            "created_at",
            "updated_at",
            "api_key",
        ]
        read_only_fields = [
            "id",
            "workspace",
            "provider",
            "configured",
            "secret_fingerprint",
            "secret_last4",
            "last_validated_at",
            "last_validation_status",
            "last_error_code",
            "created_at",
            "updated_at",
        ]

    def get_configured(self, obj) -> bool:
        return bool(obj.encrypted_secret and obj.enabled and not obj.deleted_at)


class AiProviderSettingsSerializer(serializers.Serializer):
    provider = serializers.ChoiceField(choices=Workspace.AiProvider.choices)
    model = serializers.CharField(required=False, allow_blank=True, max_length=120)
    api_key = serializers.CharField(write_only=True, required=False, allow_blank=False, trim_whitespace=True)
    enabled = serializers.BooleanField(required=False, default=True)
    allowed_capabilities = serializers.ListField(child=serializers.ChoiceField(choices=["summary", "command", "artifact"]), required=False)


class ProviderHealthSerializer(serializers.ModelSerializer):
    has_error = serializers.SerializerMethodField()
    circuit_open = serializers.SerializerMethodField()
    display_provider = serializers.SerializerMethodField()

    class Meta:
        model = ProviderHealth
        fields = ["provider", "display_provider", "status", "failure_count", "circuit_open", "circuit_open_until", "has_error", "checked_at"]
        read_only_fields = fields

    def get_has_error(self, obj) -> bool:
        return bool(obj.last_error)

    def get_circuit_open(self, obj) -> bool:
        return bool(obj.circuit_open_until and obj.circuit_open_until > timezone.now())

    def get_display_provider(self, obj) -> str:
        provider = str(obj.provider)
        if provider.startswith("openai:"):
            return "openai"
        return provider


class OutboxEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = OutboxEvent
        fields = ["id", "workspace", "aggregate_type", "aggregate_id", "event_type", "payload", "published_at", "created_at"]
        read_only_fields = fields
