from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import uuid


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0008_prd_gap_completion"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="ApprovalRequest",
            fields=[
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("action_type", models.CharField(max_length=80)),
                ("title", models.CharField(max_length=220)),
                ("status", models.CharField(choices=[("pending", "Pending"), ("approved", "Approved"), ("rejected", "Rejected"), ("expired", "Expired")], default="pending", max_length=30)),
                ("payload", models.JSONField(blank=True, default=dict)),
                ("decision_reason", models.TextField(blank=True)),
                ("resolved_at", models.DateTimeField(blank=True, null=True)),
                ("job", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="approval_requests", to="core.jobrun")),
                ("meeting", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="approval_requests", to="core.meeting")),
                ("resolved_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, to=settings.AUTH_USER_MODEL)),
                ("workflow", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="approval_requests", to="core.workflowrun")),
                ("workspace", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to="core.workspace")),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="MemoryProposal",
            fields=[
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("fact", models.TextField()),
                ("source", models.CharField(blank=True, max_length=160)),
                ("scope", models.CharField(default="meeting", max_length=80)),
                ("sensitivity", models.CharField(default="normal", max_length=40)),
                ("confidence", models.FloatField(default=0.0)),
                ("status", models.CharField(choices=[("pending", "Pending"), ("approved", "Approved"), ("rejected", "Rejected")], default="pending", max_length=30)),
                ("expires_at", models.DateTimeField(blank=True, null=True)),
                ("approved_at", models.DateTimeField(blank=True, null=True)),
                ("metadata", models.JSONField(blank=True, default=dict)),
                ("approval", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="memory_proposals", to="core.approvalrequest")),
                ("meeting", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="memory_proposals", to="core.meeting")),
                ("workflow", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="memory_proposals", to="core.workflowrun")),
                ("workspace", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to="core.workspace")),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.AddIndex(
            model_name="approvalrequest",
            index=models.Index(fields=["workspace", "meeting", "status"], name="core_approval_status_idx"),
        ),
        migrations.AddIndex(
            model_name="approvalrequest",
            index=models.Index(fields=["workspace", "workflow", "created_at"], name="core_approval_workflow_idx"),
        ),
        migrations.AddIndex(
            model_name="memoryproposal",
            index=models.Index(fields=["workspace", "meeting", "status"], name="core_memory_status_idx"),
        ),
        migrations.AddIndex(
            model_name="memoryproposal",
            index=models.Index(fields=["workspace", "workflow", "created_at"], name="core_memory_workflow_idx"),
        ),
    ]
