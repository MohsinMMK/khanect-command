"""Core API routes."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    GeneratedArtifactViewSet,
    JobRunViewSet,
    MeetingViewSet,
    ProviderHealthViewSet,
    TranscriptSegmentViewSet,
    UploadedContextViewSet,
    WorkspaceViewSet,
    health,
)

router = DefaultRouter()
router.register("workspaces", WorkspaceViewSet)
router.register("meetings", MeetingViewSet)
router.register("transcript-segments", TranscriptSegmentViewSet)
router.register("context-uploads", UploadedContextViewSet)
router.register("artifacts", GeneratedArtifactViewSet)
router.register("jobs", JobRunViewSet)
router.register("provider-health", ProviderHealthViewSet)

urlpatterns = [
    path("health/", health, name="health"),
    path("", include(router.urls)),
]
