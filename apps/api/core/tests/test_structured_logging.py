from __future__ import annotations

import json
import logging
from unittest.mock import Mock, patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings

from core.jobs import fail_job, start_job, succeed_job
from core.logging import JsonLogFormatter, sanitize_log_value
from core.models import JobRun, ProviderHealth, Workspace
from core.provider_health import ProviderCircuitOpen, assert_provider_available, record_provider_failure, record_provider_success
from core.providers import OllamaProvider, SearxngProvider
from core.tasks import health_probe


class StructuredLoggingTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="log-user", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Logs", slug="logs")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="log-user", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def log_payloads(self, captured):
        formatter = JsonLogFormatter()
        return [json.loads(formatter.format(item)) for item in captured.records]

    def test_json_formatter_and_sanitizer_redact_sensitive_fields(self):
        data = sanitize_log_value({"prompt": "secret prompt", "query": "secret query", "safe": "ok", "nested": {"token": "secret"}, "error": "prompt: secret query=C:\\tmp\\private.wav"})
        self.assertEqual(data["prompt"], "[redacted]")
        self.assertEqual(data["query"], "[redacted]")
        self.assertEqual(data["nested"]["token"], "[redacted]")
        self.assertEqual(data["safe"], "ok")
        self.assertNotIn("secret", data["error"])
        self.assertNotIn("C:\\tmp\\private.wav", data["error"])
        formatter = JsonLogFormatter()
        record = logging.LogRecord("core.test", logging.INFO, __file__, 1, "test", (), None)
        record.event = "test.event"
        record.fields = {"safe": "ok"}
        payload = json.loads(formatter.format(record))
        self.assertEqual(payload["event"], "test.event")
        self.assertEqual(payload["safe"], "ok")

    def test_request_logging_adds_request_id_and_safe_fields(self):
        with self.assertLogs("core.request", level="INFO") as logs:
            response = self.client.get("/api/health/", HTTP_X_REQUEST_ID="request-test-id")
        self.assertEqual(response["X-Request-Id"], "request-test-id")
        payload = self.log_payloads(logs)[-1]
        self.assertEqual(payload["event"], "request.completed")
        self.assertEqual(payload["request_id"], "request-test-id")
        self.assertEqual(payload["method"], "GET")
        self.assertEqual(payload["path"], "/api/health/")
        self.assertEqual(payload["status_code"], 200)
        self.assertIn("duration_ms", payload)
        self.assertNotIn("body", payload)

    def test_job_lifecycle_logs_state_transitions(self):
        job = JobRun.objects.create(workspace=self.workspace, job_type="llm.generate", provider="ollama", input={"prompt": "secret"})
        with self.assertLogs("core.job", level="INFO") as logs:
            start_job(job)
            succeed_job(job, output={"text": "do not log output"})
        payloads = self.log_payloads(logs)
        self.assertEqual(payloads[0]["event"], "job.started")
        self.assertEqual(payloads[0]["job_id"], str(job.id))
        self.assertEqual(payloads[0]["provider"], "ollama")
        self.assertIn("duration_ms", payloads[0])
        self.assertIsNone(payloads[0]["meeting_id"])
        self.assertEqual(payloads[1]["event"], "job.succeeded")
        self.assertNotIn("prompt", json.dumps(payloads))
        self.assertNotIn("do not log output", json.dumps(payloads))

        failed = JobRun.objects.create(workspace=self.workspace, job_type="research.search", provider="searxng", max_attempts=1)
        start_job(failed)
        with self.assertLogs("core.job", level="WARNING") as fail_logs:
            fail_job(failed, "prompt: secret query=/tmp/private.wav")
        payload = self.log_payloads(fail_logs)[0]
        self.assertEqual(payload["event"], "job.failed")
        self.assertEqual(payload["status"], JobRun.Status.DEAD_LETTER)
        self.assertTrue(payload["dead_letter"])
        self.assertNotIn("secret", payload["error"])
        self.assertNotIn("/tmp/private.wav", payload["error"])

    def test_provider_health_logs_success_failure_and_circuit_open(self):
        with self.assertLogs("core.provider", level="INFO") as success_logs:
            record_provider_success("ollama")
        self.assertEqual(self.log_payloads(success_logs)[0]["event"], "provider.success")

        with self.assertLogs("core.provider", level="WARNING") as failure_logs:
            health = record_provider_failure("ollama", "provider down", failure_threshold=1, cooldown_seconds=60)
        failure = self.log_payloads(failure_logs)[0]
        self.assertEqual(failure["event"], "provider.failure")
        self.assertEqual(failure["status"], ProviderHealth.Status.DOWN)
        self.assertEqual(failure["failure_count"], 1)
        self.assertEqual(failure["error"], "provider down")

        with self.assertLogs("core.provider", level="WARNING") as circuit_logs:
            with self.assertRaises(ProviderCircuitOpen):
                assert_provider_available(health.provider)
        circuit = self.log_payloads(circuit_logs)[0]
        self.assertEqual(circuit["event"], "provider.circuit_open")
        self.assertEqual(circuit["provider"], "ollama")

    @override_settings(CELERY_TASK_ALWAYS_EAGER=True, CELERY_TASK_EAGER_PROPAGATES=True)
    def test_task_boundary_logs(self):
        with self.assertLogs("core.task", level="INFO") as logs:
            result = health_probe.delay()
        self.assertEqual(result.get(), "ok")
        payloads = self.log_payloads(logs)
        events = {item["event"] for item in payloads}
        self.assertIn("task.started", events)
        self.assertIn("task.completed", events)
        self.assertTrue(any(item.get("task_name") == "core.health_probe" for item in payloads))

    def test_provider_call_logs_exclude_sensitive_inputs(self):
        result = Mock(ok=True, text="answer", model="qwen3:1.7b", status="ok", status_code=200, raw={"secret": "raw"}, error="")
        with patch("core.providers.OllamaGenerationClient") as client_cls:
            client_cls.return_value.generate.return_value = result
            with self.assertLogs("core.provider", level="INFO") as logs:
                payload = OllamaProvider(base_url="http://ollama:11434", model="qwen3:1.7b").generate("secret prompt")
        self.assertTrue(payload.ok)
        encoded = json.dumps(self.log_payloads(logs))
        self.assertIn("provider.call.started", encoded)
        self.assertIn("provider.call.completed", encoded)
        self.assertNotIn("secret prompt", encoded)
        self.assertNotIn("raw", encoded)

        with patch("core.providers.SearxngSearchProvider") as search_cls:
            search_cls.return_value.search.return_value = Mock(ok=False, results=[], query="secret query", status="error", error="network down")
            with self.assertLogs("core.provider", level="WARNING") as search_logs:
                result = SearxngProvider(base_url="http://searxng:8080").search("secret query")
        self.assertFalse(result.ok)
        encoded = json.dumps(self.log_payloads(search_logs))
        self.assertIn("provider.call.failed", encoded)
        self.assertNotIn("secret query", encoded)
