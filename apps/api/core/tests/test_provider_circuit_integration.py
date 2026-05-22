from __future__ import annotations

from datetime import timedelta
from unittest.mock import Mock, patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from core.models import ContextChunk, GeneratedArtifact, JobRun, Meeting, ProviderHealth, UploadedContext, Workspace
from core.provider_health import ProviderCircuitOpen
from core.services import ingest_context, request_agentic_workflow
from core.tasks import generate_artifact, generate_with_ollama, run_agentic_workflow, run_searxng_search


class ProviderCircuitIntegrationTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="circuit-user", password="pass")
        self.staff = User.objects.create_user(username="circuit-staff", password="pass", is_staff=True)
        self.workspace = Workspace.objects.create(owner=self.user, name="Circuit", slug="circuit")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Circuit Meeting")
        self.client = Client(HTTP_HOST="localhost")

    def make_job(self, *, provider: str, job_type: str, input_data: dict | None = None) -> JobRun:
        return JobRun.objects.create(workspace=self.workspace, provider=provider, job_type=job_type, input=input_data or {})

    def seed_open_circuit_health(self, provider: str) -> ProviderHealth:
        return ProviderHealth.objects.create(
            provider=provider,
            status=ProviderHealth.Status.DOWN,
            failure_count=3,
            circuit_open_until=timezone.now() + timedelta(minutes=5),
            last_error="previous timeout",
        )

    def test_success_resets_existing_ollama_failure_state(self):
        ProviderHealth.objects.create(
            provider="ollama",
            status=ProviderHealth.Status.DEGRADED,
            failure_count=2,
            circuit_open_until=None,
            last_error="previous timeout",
        )
        job = self.make_job(provider="ollama", job_type="llm.summary", input_data={"meeting_id": str(self.meeting.id), "prompt": "Summarize"})
        result = Mock(ok=True, data={"text": "Done", "model": "qwen3:1.7b"}, error="")

        with patch("core.tasks.OllamaProvider") as provider_cls:
            provider_cls.return_value.generate.return_value = result
            generate_with_ollama(str(job.id))

        job.refresh_from_db()
        health = ProviderHealth.objects.get(provider="ollama")
        self.assertEqual(job.status, JobRun.Status.SUCCEEDED)
        self.assertEqual(health.status, ProviderHealth.Status.OK)
        self.assertEqual(health.failure_count, 0)
        self.assertIsNone(health.circuit_open_until)

    @override_settings(PROVIDER_FAILURE_THRESHOLD=1, PROVIDER_COOLDOWN_SECONDS=60)
    def test_repeated_attempted_failure_opens_searxng_circuit(self):
        job = self.make_job(provider="searxng", job_type="research.search", input_data={"meeting_id": str(self.meeting.id), "query": "benchmarks"})
        result = Mock(ok=False, data={}, error="search timeout")

        with patch("core.tasks.SearxngProvider") as provider_cls:
            provider_cls.return_value.search.return_value = result
            with self.assertRaises(RuntimeError):
                run_searxng_search(str(job.id))

        job.refresh_from_db()
        health = ProviderHealth.objects.get(provider="searxng")
        self.assertEqual(job.status, JobRun.Status.FAILED)
        self.assertEqual(health.status, ProviderHealth.Status.DOWN)
        self.assertEqual(health.failure_count, 1)
        self.assertGreater(health.circuit_open_until, timezone.now())

    def test_open_ollama_circuit_skips_provider_without_incrementing_health(self):
        health = self.seed_open_circuit_health("ollama")
        original_until = health.circuit_open_until
        job = self.make_job(provider="ollama", job_type="llm.summary", input_data={"meeting_id": str(self.meeting.id), "prompt": "Summarize"})

        with patch("core.tasks.OllamaProvider") as provider_cls:
            with self.assertRaises(ProviderCircuitOpen):
                generate_with_ollama(str(job.id))

        provider_cls.assert_not_called()
        job.refresh_from_db()
        health.refresh_from_db()
        self.assertEqual(job.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(job.last_error, "ollama provider temporarily unavailable")
        self.assertEqual(health.failure_count, 3)
        self.assertEqual(health.circuit_open_until, original_until)

    @override_settings(EMBEDDINGS_ENABLED=False)
    def test_disabled_embeddings_use_fallback_without_provider_health_row(self):
        upload = UploadedContext.objects.create(workspace=self.workspace, name="Notes", mime_type="text/plain", content="launch pricing context")

        with patch("core.services.embed_texts") as embed_texts:
            count = ingest_context(upload)

        embed_texts.assert_not_called()
        self.assertEqual(count, 1)
        self.assertFalse(ProviderHealth.objects.filter(provider="embedding").exists())
        self.assertEqual(ContextChunk.objects.filter(upload=upload).count(), 1)

    @override_settings(EMBEDDINGS_ENABLED=True)
    def test_open_embedding_circuit_falls_back_without_incrementing_health(self):
        health = self.seed_open_circuit_health("embedding")
        original_until = health.circuit_open_until
        upload = UploadedContext.objects.create(workspace=self.workspace, name="Notes", mime_type="text/plain", content="launch pricing context")

        with patch("core.services.embed_texts") as embed_texts:
            count = ingest_context(upload)

        embed_texts.assert_not_called()
        health.refresh_from_db()
        upload.refresh_from_db()
        self.assertEqual(count, 1)
        self.assertEqual(upload.brief_status, "degraded")
        self.assertEqual(health.failure_count, 3)
        self.assertEqual(health.circuit_open_until, original_until)

    def test_open_artifacts_circuit_skips_generator_without_incrementing_health(self):
        health = self.seed_open_circuit_health("artifacts")
        original_until = health.circuit_open_until
        artifact = GeneratedArtifact.objects.create(workspace=self.workspace, meeting=self.meeting, kind=GeneratedArtifact.Kind.CHART, title="Chart")
        job = self.make_job(provider="artifacts", job_type="artifact.chart", input_data={"artifact_id": str(artifact.id), "meeting_id": str(self.meeting.id)})

        with patch("core.tasks.generate_artifact_content") as generator:
            with self.assertRaises(ProviderCircuitOpen):
                generate_artifact(str(artifact.id), str(job.id))

        generator.assert_not_called()
        artifact.refresh_from_db()
        job.refresh_from_db()
        health.refresh_from_db()
        self.assertEqual(artifact.status, "failed")
        self.assertEqual(job.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(job.last_error, "artifacts provider temporarily unavailable")
        self.assertEqual(health.failure_count, 3)
        self.assertEqual(health.circuit_open_until, original_until)

    def test_open_agno_circuit_skips_planner_without_incrementing_health(self):
        health = self.seed_open_circuit_health("agno")
        original_until = health.circuit_open_until
        with patch("core.tasks.run_agentic_workflow.apply_async"):
            workflow = request_agentic_workflow(workspace=self.workspace, meeting=self.meeting, workflow_type="war_room", prompt="Launch?")

        with patch("core.tasks.build_agentic_plan") as planner:
            with self.assertRaises(ProviderCircuitOpen):
                run_agentic_workflow(str(workflow.id))

        planner.assert_not_called()
        workflow.refresh_from_db()
        workflow.job.refresh_from_db()
        health.refresh_from_db()
        self.assertEqual(workflow.status, "failed")
        self.assertEqual(workflow.job.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(workflow.job.last_error, "agno provider temporarily unavailable")
        self.assertEqual(health.failure_count, 3)
        self.assertEqual(health.circuit_open_until, original_until)

    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1})
    @patch("core.status.check_redis", return_value={"status": "ok"})
    def test_status_and_provider_health_outputs_are_sanitized(self, _redis, _worker):
        ProviderHealth.objects.create(provider="searxng", status=ProviderHealth.Status.DEGRADED, failure_count=1, last_error="token=secret query: hidden")
        scoped_provider = f"openai:{self.workspace.id}"
        ProviderHealth.objects.create(provider=scoped_provider, status=ProviderHealth.Status.DOWN, failure_count=2, last_error="api_key=secret")

        status_response = self.client.get("/api/status/")
        status_text = status_response.content.decode()
        status_body = status_response.json()
        self.assertEqual(status_response.status_code, 200)
        self.assertTrue(all("last_error" not in provider for provider in status_body["providers"]))
        self.assertNotIn(scoped_provider, status_text)
        self.assertNotIn("secret", status_text)
        providers = {item["provider"]: item for item in status_body["providers"]}
        self.assertIn("embedding", providers)
        self.assertIn("artifacts", providers)
        self.assertTrue(providers["searxng"]["has_error"])

        self.client.login(username="circuit-user", password="pass")
        nonstaff = self.client.get("/api/provider-health/")
        self.assertNotIn(scoped_provider, nonstaff.content.decode())
        self.client.logout()

        self.client.login(username="circuit-staff", password="pass")
        staff = self.client.get("/api/provider-health/")
        staff_text = staff.content.decode()
        self.assertEqual(staff.status_code, 200)
        self.assertNotIn("last_error", staff_text)
        self.assertNotIn("api_key=secret", staff_text)
        staff_body = staff.json()
        staff_rows = staff_body["results"] if isinstance(staff_body, dict) and "results" in staff_body else staff_body
        openai_rows = [row for row in staff_rows if row["provider"] == scoped_provider]
        self.assertEqual(openai_rows[0]["display_provider"], "openai")
        self.assertTrue(openai_rows[0]["has_error"])
