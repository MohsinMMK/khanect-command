"""Core API views and viewsets."""
from __future__ import annotations

from django.db import connection
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticatedOrReadOnly
from rest_framework.response import Response

from .models import GeneratedArtifact, JobRun, Meeting, OutboxEvent, ProviderHealth, TranscriptSegment, UploadedContext, Workspace
from .serializers import (
    GeneratedArtifactSerializer,
    JobRunSerializer,
    MeetingSerializer,
    OutboxEventSerializer,
    ProviderHealthSerializer,
    TranscriptSegmentSerializer,
    UploadedContextSerializer,
    WorkspaceSerializer,
)
from .services import create_transcript_segment, ingest_context, request_artifact, retrieve_context


@api_view(["GET"])
@permission_classes([AllowAny])
def health(_request):
    db_ok = False
    try:
        with connection.cursor() as cursor:
            cursor.execute("select 1")
            db_ok = cursor.fetchone()[0] == 1
    except Exception:
        db_ok = False
    return Response(
        {
            "service": "meeting-ai-api",
            "status": "ok" if db_ok else "degraded",
            "dependencies": {"database": "ok" if db_ok else "down"},
        },
        status=status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE,
    )


class WorkspaceScopedViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        workspace_id = self.request.query_params.get("workspace")
        if workspace_id and hasattr(qs.model, "workspace_id"):
            qs = qs.filter(workspace_id=workspace_id)
        return qs


class WorkspaceViewSet(viewsets.ModelViewSet):
    queryset = Workspace.objects.order_by("name")
    serializer_class = WorkspaceSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def perform_create(self, serializer):
        owner = self.request.user if self.request.user.is_authenticated else None
        if owner is None:
            from django.contrib.auth import get_user_model

            owner = get_user_model().objects.order_by("id").first()
        serializer.save(owner=owner)


class MeetingViewSet(WorkspaceScopedViewSet):
    queryset = Meeting.objects.select_related("workspace").order_by("-created_at")
    serializer_class = MeetingSerializer

    @action(detail=True, methods=["post"])
    def end(self, _request, pk=None):
        meeting = self.get_object()
        meeting.status = Meeting.Status.ENDED
        meeting.ended_at = timezone.now()
        meeting.save(update_fields=["status", "ended_at", "updated_at"])
        return Response(self.get_serializer(meeting).data)

    @action(detail=True, methods=["get"])
    def snapshot(self, _request, pk=None):
        meeting = self.get_object()
        segments = TranscriptSegment.objects.filter(meeting=meeting).order_by("start_ms", "created_at")[:500]
        artifacts = GeneratedArtifact.objects.filter(meeting=meeting).order_by("-created_at")[:50]
        events = OutboxEvent.objects.filter(aggregate_type="meeting", aggregate_id=str(meeting.id)).order_by("created_at")[:500]
        return Response(
            {
                "meeting": self.get_serializer(meeting).data,
                "segments": TranscriptSegmentSerializer(segments, many=True).data,
                "artifacts": GeneratedArtifactSerializer(artifacts, many=True).data,
                "events": OutboxEventSerializer(events, many=True).data,
            }
        )


class TranscriptSegmentViewSet(WorkspaceScopedViewSet):
    queryset = TranscriptSegment.objects.select_related("workspace", "meeting").order_by("start_ms", "created_at")
    serializer_class = TranscriptSegmentSerializer

    def perform_create(self, serializer):
        create_transcript_segment(**serializer.validated_data)


class UploadedContextViewSet(WorkspaceScopedViewSet):
    queryset = UploadedContext.objects.select_related("workspace").order_by("-created_at")
    serializer_class = UploadedContextSerializer

    def perform_create(self, serializer):
        upload = serializer.save(status="queued")
        ingest_context(upload)

    @action(detail=False, methods=["get"])
    def search(self, request):
        workspace_id = request.query_params.get("workspace")
        query = request.query_params.get("q", "")
        if not workspace_id or not query:
            return Response({"detail": "workspace and q required"}, status=400)
        workspace = Workspace.objects.get(id=workspace_id)
        return Response({"results": retrieve_context(workspace, query)})


class GeneratedArtifactViewSet(WorkspaceScopedViewSet):
    queryset = GeneratedArtifact.objects.select_related("workspace", "meeting").order_by("-created_at")
    serializer_class = GeneratedArtifactSerializer

    def perform_create(self, serializer):
        artifact = serializer.save(status="queued")
        request_artifact(artifact)


class JobRunViewSet(WorkspaceScopedViewSet):
    queryset = JobRun.objects.order_by("-created_at")
    serializer_class = JobRunSerializer
    http_method_names = ["get", "head", "options"]


class ProviderHealthViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ProviderHealth.objects.order_by("provider")
    serializer_class = ProviderHealthSerializer
