from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from core.models import JobRun, OutboxEvent, ProviderHealth, Workspace


class BetaReadinessStatusTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="beta-readiness", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Beta Readiness", slug="beta-readiness")
        self.client = Client(HTTP_HOST="localhost")

    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "ok", "latency_ms": 1})
    def test_status_includes_beta_readiness_keys(self, _redis, _worker):
        for provider in ["faster-whisper", "ollama", "searxng", "embedding", "artifacts", "agno"]:
            ProviderHealth.objects.create(provider=provider, status=ProviderHealth.Status.OK)

        response = self.client.get("/api/status/")

        self.assertEqual(response.status_code, 200)
        readiness = response.json()["readiness"]
        self.assertEqual(
            set(readiness.keys()),
            {"database", "redis", "worker", "providers", "jobs", "outbox", "media_retention", "backup_restore_runbook"},
        )
        self.assertEqual(readiness["database"]["status"], "ok")
        self.assertEqual(readiness["redis"]["status"], "ok")
        self.assertEqual(readiness["worker"]["status"], "ok")
        self.assertEqual(readiness["providers"]["status"], "ok")
        self.assertIn("outbox", readiness["worker"]["expected_queues"])

    @override_settings(OUTBOX_BACKLOG_DEGRADED_AFTER_SECONDS=60, OUTBOX_STATUS_LIMIT=1000)
    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "ok", "latency_ms": 1})
    def test_outbox_degraded_affects_readiness(self, _redis, _worker):
        event = OutboxEvent.objects.create(
            workspace=self.workspace,
            aggregate_type="meeting",
            aggregate_id="gate",
            event_type="meeting.stale",
            payload={"meeting_id": "gate"},
            last_error="send failed",
        )
        OutboxEvent.objects.filter(id=event.id).update(created_at=timezone.now() - timedelta(seconds=90))

        response = self.client.get("/api/status/")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["status"], "degraded")
        self.assertEqual(body["readiness"]["outbox"]["status"], "degraded")
        self.assertEqual(body["readiness"]["outbox"]["unpublished_count"], 1)
        self.assertEqual(body["readiness"]["outbox"]["last_error_count"], 1)

    @override_settings(MEDIA_RETENTION_DAYS=14, MEDIA_RETENTION_DRY_RUN=True, MEDIA_RETENTION_BATCH_SIZE=25, MEDIA_RETENTION_INCLUDE_ACTIVE=False)
    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "ok", "latency_ms": 1})
    def test_media_retention_config_appears(self, _redis, _worker):
        response = self.client.get("/api/status/")

        media = response.json()["readiness"]["media_retention"]
        self.assertEqual(media["status"], "ok")
        self.assertEqual(media["retention_days"], 14)
        self.assertIs(media["dry_run_default"], True)
        self.assertEqual(media["batch_size"], 25)
        self.assertIs(media["include_active_default"], False)
        self.assertEqual(media["policy_doc"], "docs/operations/media-retention-policy.md")

    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "ok", "latency_ms": 1})
    def test_backup_runbook_is_unknown_without_execution_evidence(self, _redis, _worker):
        response = self.client.get("/api/status/")

        backup = response.json()["readiness"]["backup_restore_runbook"]
        self.assertEqual(backup["status"], "unknown")
        self.assertIn("no automated restore execution evidence", backup["reason"])
        self.assertEqual(backup["runbook_doc"], "docs/operations/backup-restore-proof.md")

    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "ok", "latency_ms": 1})
    def test_dead_letter_job_degrades_job_readiness(self, _redis, _worker):
        JobRun.objects.create(workspace=self.workspace, job_type="llm.summary", status=JobRun.Status.DEAD_LETTER)

        response = self.client.get("/api/status/")

        self.assertEqual(response.json()["readiness"]["jobs"]["status"], "degraded")
        self.assertEqual(response.json()["readiness"]["jobs"]["dead_letter_count"], 1)
