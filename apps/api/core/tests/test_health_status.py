from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.utils import timezone

from core.models import JobRun, ProviderHealth, Workspace
from core.status import check_redis, check_worker


class HealthStatusTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="health-user", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Health", slug="health")
        self.client = Client(HTTP_HOST="localhost")

    def test_health_keeps_lightweight_database_liveness_shape(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["service"], "meeting-ai-api")
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["dependencies"]["database"], "ok")

    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "ok", "latency_ms": 1})
    def test_status_reports_dependencies_providers_and_jobs(self, _redis, _worker):
        ProviderHealth.objects.create(provider="ollama", status=ProviderHealth.Status.OK, failure_count=0)
        ProviderHealth.objects.create(provider="searxng", status=ProviderHealth.Status.DEGRADED, failure_count=1, last_error="query: secret")
        JobRun.objects.create(workspace=self.workspace, job_type="llm.summary", provider="ollama", status=JobRun.Status.QUEUED, input={"prompt": "secret"})
        JobRun.objects.create(workspace=self.workspace, job_type="stt.transcribe", provider="faster-whisper", status=JobRun.Status.DEAD_LETTER, input={"storage_path": "/tmp/secret.wav"})

        response = self.client.get("/api/status/")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["service"], "meeting-ai-api")
        self.assertEqual(body["status"], "degraded")
        self.assertIn("timestamp", body)
        self.assertEqual(body["dependencies"]["database"]["status"], "ok")
        self.assertEqual(body["dependencies"]["redis"]["status"], "ok")
        self.assertEqual(body["dependencies"]["worker"]["worker_count"], 1)
        providers = {item["provider"]: item for item in body["providers"]}
        self.assertEqual(providers["ollama"]["status"], "ok")
        self.assertEqual(providers["searxng"]["status"], "degraded")
        self.assertEqual(providers["faster-whisper"]["status"], "unknown")
        self.assertNotIn("last_error", providers["searxng"])
        self.assertTrue(providers["searxng"]["has_error"])
        self.assertEqual(body["jobs"]["counts"]["queued"], 1)
        self.assertEqual(body["jobs"]["dead_letter_count"], 1)
        self.assertNotIn("prompt", str(body))
        self.assertNotIn("/tmp/secret.wav", str(body))

    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "down", "latency_ms": 1, "error": "redis unavailable"})
    def test_status_returns_503_when_redis_is_down(self, _redis, _worker):
        response = self.client.get("/api/status/")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["status"], "down")
        self.assertEqual(response.json()["dependencies"]["redis"]["status"], "down")

    @patch("core.status.check_worker", return_value={"status": "degraded", "worker_count": 0, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "ok", "latency_ms": 1})
    def test_status_is_degraded_when_worker_missing_not_down(self, _redis, _worker):
        response = self.client.get("/api/status/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "degraded")
        self.assertEqual(response.json()["dependencies"]["worker"]["status"], "degraded")

    def test_redis_check_sanitizes_errors(self):
        with patch("redis.Redis.from_url", side_effect=RuntimeError("redis://:secret@redis:6379/0 failed")):
            result = check_redis()
        self.assertEqual(result["status"], "down")
        self.assertNotIn("secret", result["error"])

    def test_worker_check_reports_degraded_without_throwing(self):
        with patch("core.status.celery_app.control.inspect", side_effect=RuntimeError("broker unavailable")):
            result = check_worker()
        self.assertEqual(result["status"], "degraded")
        self.assertEqual(result["worker_count"], 0)

    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1})
    @patch("core.status.check_redis", return_value={"status": "ok"})
    def test_provider_down_degrades_overall_but_keeps_endpoint_200(self, _redis, _worker):
        ProviderHealth.objects.create(provider="ollama", status=ProviderHealth.Status.DOWN, failure_count=3, circuit_open_until=timezone.now() + timedelta(minutes=5))
        response = self.client.get("/api/status/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "degraded")
        providers = {item["provider"]: item for item in response.json()["providers"]}
        self.assertTrue(providers["ollama"]["circuit_open"])
