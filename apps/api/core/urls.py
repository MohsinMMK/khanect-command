"""Core API routes."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AudioChunkViewSet,
    GeneratedArtifactViewSet,
    JobRunViewSet,
    MeetingViewSet,
    ProviderHealthViewSet,
    TranscriptSegmentViewSet,
    UploadedContextViewSet,
    WorkspaceViewSet,
    csrf,
    health,
    login_view,
    logout_view,
    session,
)

router = DefaultRouter()
router.register("workspaces", WorkspaceViewSet, basename="workspace")
router.register("meetings", MeetingViewSet, basename="meeting")
router.register("transcript-segments", TranscriptSegmentViewSet, basename="transcriptsegment")
router.register("context-uploads", UploadedContextViewSet, basename="contextupload")
router.register("audio-chunks", AudioChunkViewSet, basename="audiochunk")
router.register("artifacts", GeneratedArtifactViewSet, basename="artifact")
router.register("jobs", JobRunViewSet, basename="jobrun")
router.register("provider-health", ProviderHealthViewSet, basename="providerhealth")

urlpatterns = [
    path("health/", health, name="health"),
    path("auth/csrf/", csrf, name="auth-csrf"),
    path("auth/session/", session, name="auth-session"),
    path("auth/login/", login_view, name="auth-login"),
    path("auth/logout/", logout_view, name="auth-logout"),
    path("", include(router.urls)),
]
