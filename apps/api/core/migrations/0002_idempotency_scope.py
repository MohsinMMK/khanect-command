# Generated for v1.1 auth/workspace idempotency scope.
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("core", "0001_initial"),
    ]

    operations = [
        migrations.AlterUniqueTogether(name="idempotencykey", unique_together=set()),
        migrations.AddField(
            model_name="idempotencykey",
            name="user",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, to=settings.AUTH_USER_MODEL),
        ),
        migrations.AddField(
            model_name="idempotencykey",
            name="method",
            field=models.CharField(default="", max_length=12),
        ),
        migrations.AddField(
            model_name="idempotencykey",
            name="path",
            field=models.CharField(default="", max_length=300),
        ),
        migrations.AddConstraint(
            model_name="idempotencykey",
            constraint=models.UniqueConstraint(fields=("user", "workspace", "method", "path", "key"), name="uniq_idempotency_scope"),
        ),
    ]
