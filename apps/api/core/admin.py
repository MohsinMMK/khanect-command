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
    ResearchResult,
    ResearchTask,
    TranscriptSegment,
    UploadedContext,
    ToolCall,
    Workspace,
    WorkspaceMembership,
    WorkflowRun,
)

for model in [
    Workspace,
    WorkspaceMembership,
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
    ResearchTask,
    ResearchResult,
    WorkflowRun,
    ToolCall,
]:
    admin.site.register(model)
