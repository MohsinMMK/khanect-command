"""Admin registrations."""
from django.contrib import admin

from .models import (
    ActionItem,
    AudioChunk,
    ContextChunk,
    GeneratedArtifact,
    IdempotencyKey,
    JobRun,
    Meeting,
    MeetingCommand,
    MeetingDecision,
    MeetingSummary,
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
    MeetingDecision,
    ActionItem,
    MeetingCommand,
    MeetingSummary,
    IdempotencyKey,
    OutboxEvent,
    JobRun,
    ProviderHealth,
]:
    admin.site.register(model)
