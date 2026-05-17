# Generated manually for BYOK OpenAI provider.
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import uuid


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0006_meetingcommand_source_and_more"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="workspace",
            name="ai_provider",
            field=models.CharField(
                choices=[
                    ("local_extractive", "Local extractive beta"),
                    ("ollama", "Ollama"),
                    ("openai", "OpenAI BYOK"),
                ],
                default="local_extractive",
                max_length=40,
            ),
        ),
        migrations.AddField(
            model_name="workspace",
            name="ai_model",
            field=models.CharField(blank=True, max_length=120),
        ),
        migrations.CreateModel(
            name="ProviderCredential",
            fields=[
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("provider", models.CharField(choices=[("openai", "OpenAI")], max_length=40)),
                ("encrypted_secret", models.TextField(blank=True)),
                ("secret_key_id", models.CharField(blank=True, max_length=40)),
                ("secret_fingerprint", models.CharField(blank=True, max_length=80)),
                ("secret_last4", models.CharField(blank=True, max_length=12)),
                ("model", models.CharField(blank=True, max_length=120)),
                ("enabled", models.BooleanField(default=True)),
                ("allowed_capabilities", models.JSONField(blank=True, default=list)),
                ("last_validated_at", models.DateTimeField(blank=True, null=True)),
                ("last_validation_status", models.CharField(blank=True, max_length=40)),
                ("last_error_code", models.CharField(blank=True, max_length=120)),
                ("deleted_at", models.DateTimeField(blank=True, null=True)),
                ("created_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="provider_credentials", to=settings.AUTH_USER_MODEL)),
                ("workspace", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="provider_credentials", to="core.workspace")),
            ],
        ),
        migrations.AddConstraint(
            model_name="providercredential",
            constraint=models.UniqueConstraint(fields=("workspace", "provider"), name="uniq_provider_credential_workspace"),
        ),
        migrations.AddIndex(
            model_name="providercredential",
            index=models.Index(fields=["workspace", "provider", "enabled"], name="core_provider_cred_lookup_idx"),
        ),
    ]
