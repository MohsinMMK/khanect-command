"""Admin registrations."""
from django.contrib import admin

from .models import (
    AudioChunk,
    ContextChunk,
    GeneratedArtifact,
    IdempotencyKey,
    JobRun,
    Meeting,
    OutboxEvent,
    ProviderHealth,
    TranscriptSegment,
    UploadedContext,
    Workspace,
)

for model in [
    Workspace,
    Meeting,
    TranscriptSegment,
    UploadedContext,
    ContextChunk,
    AudioChunk,
    GeneratedArtifact,
    IdempotencyKey,
    OutboxEvent,
    JobRun,
    ProviderHealth,
]:
    admin.site.register(model)
