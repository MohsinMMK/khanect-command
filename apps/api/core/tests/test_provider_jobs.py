from __future__ import annotations

import json
from unittest.mock import Mock, patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from core.models import JobRun, Meeting, OutboxEvent, ProviderHealth, Workspace
from core.tasks import generate_with_ollama, run_searxng_search


class ProviderJobTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="provider-user", password="pass")
        self.other_user = User.objects.create_user(username="provider-other", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Provider Workspace", slug="provider-workspace")
        self.other_workspace = Workspace.objects.create(owner=self.other_user, name="Other Workspace", slug="other-workspace")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Provider Meeting")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Other Meeting")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="provider-user", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def post_json(self, path: str, payload: dict, **extra):
        return self.client.post(path, data=json.dumps(payload), content_type="application/json", **extra)

    def test_generate_endpoint_queues_llm_job(self):
        with patch("core.tasks.generate_with_ollama.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                response = self.post_json(
                    f"/api/meetings/{self.meeting.id}/generate/",
                    {"prompt": "Summarize decisions", "purpose": "summary"},
                    HTTP_IDEMPOTENCY_KEY="generate-happy",
                )

        self.assertEqual(response.status_code, 202)
        body = response.json()
        job = JobRun.objects.get(id=body["id"])
        self.assertEqual(job.provider, "ollama")
        self.assertEqual(job.job_type, "llm.summary")
        self.assertEqual(job.input["prompt"], "Summarize decisions")
        self.assertEqual(job.input["meeting_id"], str(self.meeting.id))
        apply_async.assert_called_once_with(args=[str(job.id)], queue="llm")
        self.assertTrue(OutboxEvent.objects.filter(event_type="llm.queued", aggregate_id=str(job.id)).exists())

    def test_research_endpoint_queues_searxng_job(self):
        with patch("core.tasks.run_searxng_search.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                response = self.post_json(
                    f"/api/meetings/{self.meeting.id}/research/",
                    {"query": "cpu whisper benchmarks", "max_results": 3},
                    HTTP_IDEMPOTENCY_KEY="research-happy",
                )

        self.assertEqual(response.status_code, 202)
        body = response.json()
        job = JobRun.objects.get(id=body["id"])
        self.assertEqual(job.provider, "searxng")
        self.assertEqual(job.job_type, "research.search")
        self.assertEqual(job.input["query"], "cpu whisper benchmarks")
        self.assertEqual(job.input["max_results"], 3)
        apply_async.assert_called_once_with(args=[str(job.id)], queue="research")
        self.assertTrue(OutboxEvent.objects.filter(event_type="research.queued", payload__job_id=str(job.id)).exists())

    def test_provider_job_endpoints_reject_cross_workspace_meetings(self):
        generate = self.post_json(f"/api/meetings/{self.other_meeting.id}/generate/", {"prompt": "No leak"}, HTTP_IDEMPOTENCY_KEY="generate-other")
        research = self.post_json(f"/api/meetings/{self.other_meeting.id}/research/", {"query": "No leak"}, HTTP_IDEMPOTENCY_KEY="research-other")

        self.assertEqual(generate.status_code, 404)
        self.assertEqual(research.status_code, 404)

    def test_generate_with_ollama_task_records_success(self):
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="llm.summary",
            provider="ollama",
            input={"meeting_id": str(self.meeting.id), "prompt": "Summarize"},
        )
        result = Mock(ok=True, data={"text": "Done", "model": "qwen3:1.7b"}, error="")

        with patch("core.tasks.OllamaProvider") as provider_cls:
            provider_cls.return_value.generate.return_value = result
            output = generate_with_ollama(str(job.id))

        job.refresh_from_db()
        self.assertEqual(output["text"], "Done")
        self.assertEqual(job.status, JobRun.Status.SUCCEEDED)
        self.assertEqual(job.output["text"], "Done")
        self.assertEqual(ProviderHealth.objects.get(provider="ollama").status, ProviderHealth.Status.OK)
        self.assertTrue(OutboxEvent.objects.filter(event_type="llm.completed", aggregate_id=str(job.id)).exists())

    def test_run_searxng_search_task_records_failure(self):
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="research.search",
            provider="searxng",
            input={"meeting_id": str(self.meeting.id), "query": "benchmarks"},
        )
        result = Mock(ok=False, data={}, error="search timeout")

        with patch("core.tasks.SearxngProvider") as provider_cls:
            provider_cls.return_value.search.return_value = result
            with self.assertRaises(RuntimeError):
                run_searxng_search(str(job.id))

        job.refresh_from_db()
        self.assertEqual(job.status, JobRun.Status.FAILED)
        self.assertEqual(job.last_error, "search timeout")
        health = ProviderHealth.objects.get(provider="searxng")
        self.assertEqual(health.status, ProviderHealth.Status.DEGRADED)
        self.assertTrue(OutboxEvent.objects.filter(event_type="research.failed", aggregate_id=str(job.id)).exists())
