"""DRF serializers."""
from __future__ import annotations

from django.contrib.auth import authenticate, get_user_model
from rest_framework import serializers

from .models import (
    AudioChunk,
    GeneratedArtifact,
    JobRun,
    Meeting,
    OutboxEvent,
    ProviderHealth,
    TranscriptSegment,
    UploadedContext,
    Workspace,
)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ["id", "username", "email"]
        read_only_fields = fields


class WorkspaceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Workspace
        fields = ["id", "name", "slug", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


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
        fields = ["id", "workspace", "name", "mime_type", "content", "status", "created_at"]
        read_only_fields = ["id", "workspace", "status", "created_at"]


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
    class Meta:
        model = GeneratedArtifact
        fields = ["id", "workspace", "meeting", "kind", "title", "status", "content_json", "file_path", "error_message", "created_at"]
        read_only_fields = ["id", "workspace", "status", "content_json", "file_path", "error_message", "created_at"]


class JobRunSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobRun
        fields = ["id", "workspace", "job_type", "status", "provider", "attempts", "max_attempts", "input", "output", "last_error", "created_at", "updated_at"]
        read_only_fields = fields


class ProviderHealthSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProviderHealth
        fields = ["provider", "status", "failure_count", "circuit_open_until", "last_error", "checked_at"]
        read_only_fields = fields


class OutboxEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = OutboxEvent
        fields = ["id", "workspace", "aggregate_type", "aggregate_id", "event_type", "payload", "published_at", "created_at"]
        read_only_fields = fields
