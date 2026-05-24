"""Core domain and reliability models."""
from __future__ import annotations

import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone
from pgvector.django import VectorField


class TimestampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Workspace(TimestampedModel):
    class AiProvider(models.TextChoices):
        LOCAL = "local_extractive", "Local extractive beta"
        OLLAMA = "ollama", "Ollama"
        OPENAI = "openai", "OpenAI BYOK"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=180, unique=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="workspaces")
    ai_provider = models.CharField(max_length=40, choices=AiProvider.choices, default=AiProvider.LOCAL)
    ai_model = models.CharField(max_length=120, blank=True)

    def __str__(self) -> str:
        return self.name


class WorkspaceMembership(TimestampedModel):
    class Role(models.TextChoices):
        OWNER = "owner", "Owner"
        ADMIN = "admin", "Admin"
        MEMBER = "member", "Member"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name="memberships")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="workspace_memberships")
    role = models.CharField(max_length=30, choices=Role.choices, default=Role.MEMBER)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["workspace", "user"], name="uniq_workspace_membership_user")]
        indexes = [models.Index(fields=["user", "workspace", "role"], name="core_member_user_workspace_idx")]


class Meeting(TimestampedModel):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        ENDED = "ended", "Ended"
        ARCHIVED = "archived", "Archived"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name="meetings")
    title = models.CharField(max_length=220)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    started_at = models.DateTimeField(default=timezone.now)
    ended_at = models.DateTimeField(null=True, blank=True)

    def __str__(self) -> str:
        return self.title


class TranscriptSegment(TimestampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="transcript_segments")
    speaker = models.CharField(max_length=120, blank=True)
    text = models.TextField()
    source = models.CharField(max_length=40, default="manual")
    start_ms = models.PositiveIntegerField(default=0)
    end_ms = models.PositiveIntegerField(default=0)
    confidence = models.FloatField(null=True, blank=True)
    revision = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["start_ms", "created_at"]
        indexes = [models.Index(fields=["workspace", "meeting", "created_at"], name="core_transc_workspa_67cf09_idx")]


class UploadedContext(TimestampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name="context_uploads")
    name = models.CharField(max_length=220)
    mime_type = models.CharField(max_length=120)
    content = models.TextField(blank=True)
    status = models.CharField(max_length=30, default="queued")
    brief_status = models.CharField(max_length=30, default="pending")
    pre_meeting_brief = models.TextField(blank=True)


class ContextChunk(TimestampedModel):
    class SourceType(models.TextChoices):
        UPLOADED_CONTEXT = "uploaded_context", "Uploaded context"
        TRANSCRIPT_SEGMENT = "transcript_segment", "Transcript segment"
        DECISION = "decision", "Decision"
        ACTION_ITEM = "action_item", "Action item"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, null=True, blank=True, related_name="context_chunks")
    upload = models.ForeignKey(UploadedContext, on_delete=models.CASCADE, null=True, blank=True, related_name="chunks")
    source_type = models.CharField(max_length=40, choices=SourceType.choices, default=SourceType.UPLOADED_CONTEXT)
    source_id = models.UUIDField(null=True, blank=True)
    ordinal = models.PositiveIntegerField()
    text = models.TextField()
    embedding = VectorField(dimensions=384, null=True, blank=True)

    class Meta:
        unique_together = [("upload", "ordinal")]
        indexes = [
            models.Index(fields=["workspace", "source_type", "meeting", "created_at"], name="core_chunk_scope_idx"),
            models.Index(fields=["workspace", "source_type", "source_id"], name="core_chunk_source_idx"),
        ]


class AudioChunk(TimestampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="audio_chunks")
    storage_path = models.CharField(max_length=500)
    start_ms = models.PositiveIntegerField(default=0)
    end_ms = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=30, default="queued")
    attempts = models.PositiveIntegerField(default=0)
    last_error = models.TextField(blank=True)


class GeneratedArtifact(TimestampedModel):
    class Kind(models.TextChoices):
        MERMAID = "mermaid", "Mermaid"
        CHART = "chart", "Chart JSON"
        PPTX = "pptx", "PowerPoint"
        CANVAS = "canvas", "Khanect Canvas"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="artifacts")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    title = models.CharField(max_length=220)
    status = models.CharField(max_length=30, default="queued")
    content_json = models.JSONField(default=dict, blank=True)
    file_path = models.CharField(max_length=500, blank=True)
    error_message = models.TextField(blank=True)


class CanvasScene(TimestampedModel):
    class SourceType(models.TextChoices):
        MANUAL = "manual", "Manual"
        ARTIFACT = "artifact", "Artifact"
        MERMAID = "mermaid", "Mermaid"
        AI_SCENE = "ai_scene", "AI scene"

    class Status(models.TextChoices):
        READY = "ready", "Ready"
        SAVING = "saving", "Saving"
        FAILED = "failed", "Failed"
        CONFLICT = "conflict", "Conflict"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name="canvas_scenes")
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="canvas_scenes")
    artifact = models.ForeignKey(GeneratedArtifact, on_delete=models.SET_NULL, null=True, blank=True, related_name="canvas_scenes")
    source_type = models.CharField(max_length=30, choices=SourceType.choices, default=SourceType.MANUAL)
    source_text = models.TextField(blank=True, default="")
    scene_json = models.JSONField(default=dict, blank=True)
    version = models.PositiveIntegerField(default=1)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.READY)
    last_error = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-updated_at", "-created_at"]
        indexes = [
            models.Index(fields=["workspace", "meeting", "updated_at"], name="core_scene_workspace_meet_idx"),
            models.Index(fields=["workspace", "artifact"], name="core_scene_artifact_idx"),
        ]

    def __str__(self) -> str:
        return f"Canvas scene for {self.meeting_id} v{self.version}"


class MeetingDecision(TimestampedModel):
    class Status(models.TextChoices):
        PROPOSED = "proposed", "Proposed"
        ACCEPTED = "accepted", "Accepted"
        SUPERSEDED = "superseded", "Superseded"
        REVERSED = "reversed", "Reversed"

    class Source(models.TextChoices):
        MANUAL = "manual", "Manual"
        AI = "ai", "AI"
        IMPORTED = "imported", "Imported"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="decisions")
    transcript_segment = models.ForeignKey(TranscriptSegment, on_delete=models.SET_NULL, null=True, blank=True, related_name="decisions")
    title = models.CharField(max_length=220)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.ACCEPTED)
    source = models.CharField(max_length=30, choices=Source.choices, default=Source.MANUAL)
    decided_by = models.CharField(max_length=160, blank=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    confidence = models.FloatField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["workspace", "meeting", "created_at"], name="core_decision_work_meet_idx"),
            models.Index(fields=["workspace", "meeting", "status"], name="core_decision_status_idx"),
        ]


class ActionItem(TimestampedModel):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        IN_PROGRESS = "in_progress", "In progress"
        DONE = "done", "Done"
        BLOCKED = "blocked", "Blocked"
        CANCELED = "canceled", "Canceled"

    class Source(models.TextChoices):
        MANUAL = "manual", "Manual"
        AI = "ai", "AI"
        IMPORTED = "imported", "Imported"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="action_items")
    transcript_segment = models.ForeignKey(TranscriptSegment, on_delete=models.SET_NULL, null=True, blank=True, related_name="action_items")
    title = models.CharField(max_length=220)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.OPEN)
    source = models.CharField(max_length=30, choices=Source.choices, default=Source.MANUAL)
    owner_label = models.CharField(max_length=160, blank=True)
    due_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    confidence = models.FloatField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["status", "due_at", "-created_at"]
        indexes = [
            models.Index(fields=["workspace", "meeting", "created_at"], name="core_action_work_meet_idx"),
            models.Index(fields=["workspace", "meeting", "status"], name="core_action_status_idx"),
        ]


class MeetingCommand(TimestampedModel):
    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        UNSUPPORTED = "unsupported", "Unsupported"

    class CommandType(models.TextChoices):
        SUMMARY_REFRESH = "summary_refresh", "Summary refresh"
        RESEARCH_SEARCH = "research_search", "Research search"
        ARTIFACT_REQUEST = "artifact_request", "Artifact request"
        AGENTIC_WORKFLOW = "agentic_workflow", "Agentic workflow"
        UNSUPPORTED = "unsupported", "Unsupported"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="commands")
    transcript_segment = models.ForeignKey(TranscriptSegment, on_delete=models.SET_NULL, null=True, blank=True, related_name="commands")
    job = models.ForeignKey("JobRun", on_delete=models.SET_NULL, null=True, blank=True, related_name="meeting_commands")
    source = models.CharField(max_length=30, default="manual")
    command_text = models.TextField()
    command_type = models.CharField(max_length=40, choices=CommandType.choices, default=CommandType.UNSUPPORTED)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.QUEUED)
    result = models.JSONField(default=dict, blank=True)
    result_text = models.TextField(blank=True)
    error_message = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["workspace", "meeting", "created_at"], name="core_command_work_meet_idx"),
            models.Index(fields=["workspace", "meeting", "status"], name="core_command_status_idx"),
        ]


class MeetingSummary(TimestampedModel):
    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        READY = "ready", "Ready"
        FAILED = "failed", "Failed"

    class Source(models.TextChoices):
        AUTO = "auto", "Auto"
        MANUAL = "manual", "Manual"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="summaries")
    job = models.ForeignKey("JobRun", on_delete=models.SET_NULL, null=True, blank=True, related_name="meeting_summaries")
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.QUEUED)
    source = models.CharField(max_length=30, choices=Source.choices, default=Source.AUTO)
    revision = models.PositiveIntegerField(default=1)
    summary_text = models.TextField(blank=True)
    key_points = models.JSONField(default=list, blank=True)
    open_questions = models.JSONField(default=list, blank=True)
    context_refs = models.JSONField(default=list, blank=True)
    transcript_segment_count = models.PositiveIntegerField(default=0)
    from_segment = models.ForeignKey(TranscriptSegment, on_delete=models.SET_NULL, null=True, blank=True, related_name="summary_starts")
    to_segment = models.ForeignKey(TranscriptSegment, on_delete=models.SET_NULL, null=True, blank=True, related_name="summary_ends")
    model_name = models.CharField(max_length=120, blank=True)
    error_message = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-revision", "-created_at"]
        indexes = [
            models.Index(fields=["workspace", "meeting", "revision"], name="core_summary_revision_idx"),
            models.Index(fields=["workspace", "meeting", "status"], name="core_summary_status_idx"),
        ]


class ResearchTask(TimestampedModel):
    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        READY = "ready", "Ready"
        FAILED = "failed", "Failed"

    class TriggerSource(models.TextChoices):
        VOICE_COMMAND = "voice_command", "Voice command"
        TYPED_COMMAND = "typed_command", "Typed command"
        AGENT_INFERENCE = "agent_inference", "Agent inference"
        MANUAL = "manual", "Manual"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="research_tasks")
    job = models.ForeignKey("JobRun", on_delete=models.SET_NULL, null=True, blank=True, related_name="research_tasks")
    query = models.TextField()
    trigger_source = models.CharField(max_length=40, choices=TriggerSource.choices, default=TriggerSource.MANUAL)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.QUEUED)
    summary = models.TextField(blank=True)
    error_message = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["workspace", "meeting", "created_at"], name="core_research_work_meet_idx"),
            models.Index(fields=["workspace", "meeting", "status"], name="core_research_status_idx"),
        ]


class ResearchResult(TimestampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="research_results")
    task = models.ForeignKey(ResearchTask, on_delete=models.CASCADE, related_name="results")
    title = models.CharField(max_length=300)
    url = models.URLField(max_length=1000)
    snippet = models.TextField(blank=True)
    source = models.CharField(max_length=160, blank=True)
    score = models.FloatField(null=True, blank=True)
    published_at = models.CharField(max_length=120, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["created_at"]
        indexes = [models.Index(fields=["workspace", "meeting", "created_at"], name="core_result_work_meet_idx")]


class WorkflowRun(TimestampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, null=True, blank=True)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, null=True, blank=True, related_name="workflow_runs")
    job = models.ForeignKey("JobRun", on_delete=models.SET_NULL, null=True, blank=True, related_name="workflow_runs")
    workflow_type = models.CharField(max_length=120)
    status = models.CharField(max_length=30, default="queued")
    metadata = models.JSONField(default=dict, blank=True)


class ToolCall(TimestampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, null=True, blank=True)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, null=True, blank=True, related_name="tool_calls")
    workflow = models.ForeignKey(WorkflowRun, on_delete=models.SET_NULL, null=True, blank=True, related_name="tool_calls")
    job = models.ForeignKey("JobRun", on_delete=models.SET_NULL, null=True, blank=True, related_name="tool_calls")
    tool_name = models.CharField(max_length=120)
    status = models.CharField(max_length=30, default="queued")
    input = models.JSONField(default=dict, blank=True)
    output = models.JSONField(default=dict, blank=True)
    error_message = models.TextField(blank=True)


class ApprovalRequest(TimestampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        EXPIRED = "expired", "Expired"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="approval_requests")
    workflow = models.ForeignKey(WorkflowRun, on_delete=models.CASCADE, related_name="approval_requests")
    job = models.ForeignKey("JobRun", on_delete=models.SET_NULL, null=True, blank=True, related_name="approval_requests")
    action_type = models.CharField(max_length=80)
    title = models.CharField(max_length=220)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.PENDING)
    payload = models.JSONField(default=dict, blank=True)
    decision_reason = models.TextField(blank=True)
    resolved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["workspace", "meeting", "status"], name="core_approval_status_idx"),
            models.Index(fields=["workspace", "workflow", "created_at"], name="core_approval_workflow_idx"),
        ]


class MemoryProposal(TimestampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name="memory_proposals")
    workflow = models.ForeignKey(WorkflowRun, on_delete=models.CASCADE, related_name="memory_proposals")
    approval = models.ForeignKey(ApprovalRequest, on_delete=models.SET_NULL, null=True, blank=True, related_name="memory_proposals")
    fact = models.TextField()
    source = models.CharField(max_length=160, blank=True)
    scope = models.CharField(max_length=80, default="meeting")
    sensitivity = models.CharField(max_length=40, default="normal")
    confidence = models.FloatField(default=0.0)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.PENDING)
    expires_at = models.DateTimeField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["workspace", "meeting", "status"], name="core_memory_status_idx"),
            models.Index(fields=["workspace", "workflow", "created_at"], name="core_memory_workflow_idx"),
        ]


class IdempotencyKey(TimestampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, null=True, blank=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True)
    key = models.CharField(max_length=160)
    method = models.CharField(max_length=12, default="")
    path = models.CharField(max_length=300, default="")
    request_hash = models.CharField(max_length=128)
    response_status = models.PositiveSmallIntegerField(null=True, blank=True)
    response_body = models.JSONField(default=dict, blank=True)
    locked_until = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "workspace", "method", "path", "key"], name="uniq_idempotency_scope")
        ]


class OutboxEvent(TimestampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        IN_PROGRESS = "in_progress", "In progress"
        FAILED = "failed", "Failed"
        PUBLISHED = "published", "Published"
        DEAD_LETTER = "dead_letter", "Dead letter"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, null=True, blank=True)
    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, null=True, blank=True)
    aggregate_type = models.CharField(max_length=80)
    aggregate_id = models.CharField(max_length=80)
    event_type = models.CharField(max_length=120)
    payload = models.JSONField(default=dict)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    published_at = models.DateTimeField(null=True, blank=True)
    next_attempt_at = models.DateTimeField(null=True, blank=True)
    last_attempt_at = models.DateTimeField(null=True, blank=True)
    locked_at = models.DateTimeField(null=True, blank=True)
    locked_by = models.CharField(max_length=120, blank=True)
    dead_lettered_at = models.DateTimeField(null=True, blank=True)
    max_attempts = models.PositiveIntegerField(default=10)
    attempts = models.PositiveIntegerField(default=0)
    last_error = models.TextField(blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["published_at", "created_at"], name="core_outbox_publish_25f52d_idx"),
            models.Index(fields=["status", "next_attempt_at", "created_at"], name="core_outbox_retry_idx"),
            models.Index(fields=["workspace", "meeting", "created_at", "id"], name="core_outbox_replay_idx"),
        ]


class JobRun(TimestampedModel):
    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        SUCCEEDED = "succeeded", "Succeeded"
        FAILED = "failed", "Failed"
        DEAD_LETTER = "dead_letter", "Dead letter"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, null=True, blank=True)
    job_type = models.CharField(max_length=120)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.QUEUED)
    provider = models.CharField(max_length=80, blank=True)
    attempts = models.PositiveIntegerField(default=0)
    max_attempts = models.PositiveIntegerField(default=3)
    input = models.JSONField(default=dict, blank=True)
    output = models.JSONField(default=dict, blank=True)
    last_error = models.TextField(blank=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)


class ProviderCredential(TimestampedModel):
    class Provider(models.TextChoices):
        OPENAI = "openai", "OpenAI"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name="provider_credentials")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="provider_credentials")
    provider = models.CharField(max_length=40, choices=Provider.choices)
    encrypted_secret = models.TextField(blank=True)
    secret_key_id = models.CharField(max_length=40, blank=True)
    secret_fingerprint = models.CharField(max_length=80, blank=True)
    secret_last4 = models.CharField(max_length=12, blank=True)
    model = models.CharField(max_length=120, blank=True)
    enabled = models.BooleanField(default=True)
    allowed_capabilities = models.JSONField(default=list, blank=True)
    last_validated_at = models.DateTimeField(null=True, blank=True)
    last_validation_status = models.CharField(max_length=40, blank=True)
    last_error_code = models.CharField(max_length=120, blank=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["workspace", "provider"], name="uniq_provider_credential_workspace")]
        indexes = [models.Index(fields=["workspace", "provider", "enabled"], name="core_provider_cred_lookup_idx")]


class ProviderHealth(TimestampedModel):
    class Status(models.TextChoices):
        OK = "ok", "OK"
        DEGRADED = "degraded", "Degraded"
        DOWN = "down", "Down"

    provider = models.CharField(max_length=80, unique=True)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.OK)
    failure_count = models.PositiveIntegerField(default=0)
    circuit_open_until = models.DateTimeField(null=True, blank=True)
    last_error = models.TextField(blank=True)
    checked_at = models.DateTimeField(default=timezone.now)
