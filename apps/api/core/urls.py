"""Core API routes."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ActionItemViewSet,
    AudioChunkViewSet,
    CanvasSceneViewSet,
    GeneratedArtifactViewSet,
    JobRunViewSet,
    MeetingCommandViewSet,
    MeetingDecisionViewSet,
    MeetingViewSet,
    ProviderHealthViewSet,
    TranscriptSegmentViewSet,
    UploadedContextViewSet,
    WorkspaceViewSet,
    csrf,
    health,
    login_view,
    logout_view,
    monitoring_api,
    monitoring_view,
    resolve_approval,
    session,
    system_status,
)

router = DefaultRouter()
router.register("workspaces", WorkspaceViewSet, basename="workspace")
router.register("meetings", MeetingViewSet, basename="meeting")
router.register("transcript-segments", TranscriptSegmentViewSet, basename="transcriptsegment")
router.register("context-uploads", UploadedContextViewSet, basename="contextupload")
router.register("audio-chunks", AudioChunkViewSet, basename="audiochunk")
router.register("artifacts", GeneratedArtifactViewSet, basename="artifact")
router.register("canvas-scenes", CanvasSceneViewSet, basename="canvas-scene")
router.register("decisions", MeetingDecisionViewSet, basename="decision")
router.register("action-items", ActionItemViewSet, basename="actionitem")
router.register("commands", MeetingCommandViewSet, basename="command")
router.register("jobs", JobRunViewSet, basename="jobrun")
router.register("provider-health", ProviderHealthViewSet, basename="providerhealth")

urlpatterns = [
    path("health/", health, name="health"),
    path("status/", system_status, name="system-status"),
    path("auth/csrf/", csrf, name="auth-csrf"),
    path("auth/session/", session, name="auth-session"),
    path("auth/login/", login_view, name="auth-login"),
    path("auth/logout/", logout_view, name="auth-logout"),
    path("approvals/<uuid:approval_id>/resolve/", resolve_approval, name="approval-resolve"),
    path("admin/monitoring/", monitoring_view, name="monitoring-admin"),
    path("monitoring/", monitoring_api, name="monitoring-api"),
    path("", include(router.urls)),
]
