# Generated manually for PRD gap completion models.
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import uuid


def backfill_owner_memberships(apps, schema_editor):
    Workspace = apps.get_model("core", "Workspace")
    WorkspaceMembership = apps.get_model("core", "WorkspaceMembership")
    rows = [
        WorkspaceMembership(workspace_id=workspace.id, user_id=workspace.owner_id, role="owner")
        for workspace in Workspace.objects.all()
    ]
    WorkspaceMembership.objects.bulk_create(rows, ignore_conflicts=True)


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0007_byok_provider_credentials"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="uploadedcontext",
            name="brief_status",
            field=models.CharField(default="pending", max_length=30),
        ),
        migrations.AddField(
            model_name="uploadedcontext",
            name="pre_meeting_brief",
            field=models.TextField(blank=True),
        ),
        migrations.CreateModel(
            name="WorkspaceMembership",
            fields=[
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("role", models.CharField(choices=[("owner", "Owner"), ("admin", "Admin"), ("member", "Member")], default="member", max_length=30)),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="workspace_memberships", to=settings.AUTH_USER_MODEL)),
                ("workspace", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="memberships", to="core.workspace")),
            ],
        ),
        migrations.CreateModel(
            name="ResearchTask",
            fields=[
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("query", models.TextField()),
                ("trigger_source", models.CharField(choices=[("voice_command", "Voice command"), ("typed_command", "Typed command"), ("agent_inference", "Agent inference"), ("manual", "Manual")], default="manual", max_length=40)),
                ("status", models.CharField(choices=[("queued", "Queued"), ("running", "Running"), ("ready", "Ready"), ("failed", "Failed")], default="queued", max_length=30)),
                ("summary", models.TextField(blank=True)),
                ("error_message", models.TextField(blank=True)),
                ("metadata", models.JSONField(blank=True, default=dict)),
                ("job", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="research_tasks", to="core.jobrun")),
                ("meeting", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="research_tasks", to="core.meeting")),
                ("workspace", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to="core.workspace")),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="ResearchResult",
            fields=[
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("title", models.CharField(max_length=300)),
                ("url", models.URLField(max_length=1000)),
                ("snippet", models.TextField(blank=True)),
                ("source", models.CharField(blank=True, max_length=160)),
                ("score", models.FloatField(blank=True, null=True)),
                ("published_at", models.CharField(blank=True, max_length=120)),
                ("metadata", models.JSONField(blank=True, default=dict)),
                ("meeting", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="research_results", to="core.meeting")),
                ("task", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="results", to="core.researchtask")),
                ("workspace", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to="core.workspace")),
            ],
            options={"ordering": ["created_at"]},
        ),
        migrations.CreateModel(
            name="WorkflowRun",
            fields=[
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("workflow_type", models.CharField(max_length=120)),
                ("status", models.CharField(default="queued", max_length=30)),
                ("metadata", models.JSONField(blank=True, default=dict)),
                ("job", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="workflow_runs", to="core.jobrun")),
                ("meeting", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="workflow_runs", to="core.meeting")),
                ("workspace", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, to="core.workspace")),
            ],
        ),
        migrations.CreateModel(
            name="ToolCall",
            fields=[
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("tool_name", models.CharField(max_length=120)),
                ("status", models.CharField(default="queued", max_length=30)),
                ("input", models.JSONField(blank=True, default=dict)),
                ("output", models.JSONField(blank=True, default=dict)),
                ("error_message", models.TextField(blank=True)),
                ("job", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="tool_calls", to="core.jobrun")),
                ("meeting", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="tool_calls", to="core.meeting")),
                ("workflow", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="tool_calls", to="core.workflowrun")),
                ("workspace", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, to="core.workspace")),
            ],
        ),
        migrations.AddConstraint(
            model_name="workspacemembership",
            constraint=models.UniqueConstraint(fields=("workspace", "user"), name="uniq_workspace_membership_user"),
        ),
        migrations.AddIndex(
            model_name="workspacemembership",
            index=models.Index(fields=["user", "workspace", "role"], name="core_member_user_workspace_idx"),
        ),
        migrations.AddIndex(
            model_name="researchtask",
            index=models.Index(fields=["workspace", "meeting", "created_at"], name="core_research_work_meet_idx"),
        ),
        migrations.AddIndex(
            model_name="researchtask",
            index=models.Index(fields=["workspace", "meeting", "status"], name="core_research_status_idx"),
        ),
        migrations.AddIndex(
            model_name="researchresult",
            index=models.Index(fields=["workspace", "meeting", "created_at"], name="core_result_work_meet_idx"),
        ),
        migrations.RunPython(backfill_owner_memberships, migrations.RunPython.noop),
    ]
