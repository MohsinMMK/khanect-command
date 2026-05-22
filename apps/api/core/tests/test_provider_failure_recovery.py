from __future__ import annotations

from unittest.mock import Mock, patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from core.models import AudioChunk, JobRun, Meeting, ProviderHealth, TranscriptSegment, Workspace
from core.providers import ProviderResult
from core.tasks import generate_with_ollama, run_searxng_search, transcribe_audio_chunk


@override_settings(PROVIDER_FAILURE_THRESHOLD=1, PROVIDER_COOLDOWN_SECONDS=60)
class ProviderFailureRecoveryTests(TestCase):
    def setUp(self):
        user = get_user_model().objects.create_user(username="provider-recovery", password="pass")
        self.workspace = Workspace.objects.create(owner=user, name="Provider Recovery", slug="provider-recovery")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Provider Recovery Meeting")
        self.client = Client(HTTP_HOST="localhost")

    def make_job(self, *, job_type: str, provider: str, input: dict | None = None, max_attempts: int = 1) -> JobRun:
        return JobRun.objects.create(
            workspace=self.workspace,
            job_type=job_type,
            provider=provider,
            input={"meeting_id": str(self.meeting.id), **(input or {})},
            max_attempts=max_attempts,
        )

    def test_stt_failure_marks_provider_down_and_job_dead_letter(self):
        chunk = AudioChunk.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            storage_path="/tmp/provider-recovery.wav",
            start_ms=0,
            end_ms=5000,
        )
        job = self.make_job(job_type="stt.transcribe", provider="faster-whisper", input={"audio_chunk_id": str(chunk.id)})

        with patch("core.tasks.FasterWhisperProvider") as provider_cls:
            provider_cls.return_value.transcribe_chunk.return_value = ProviderResult(False, {}, "stt model timeout")
            with self.assertRaises(RuntimeError):
                transcribe_audio_chunk(str(chunk.id), str(job.id))

        chunk.refresh_from_db()
        job.refresh_from_db()
        health = ProviderHealth.objects.get(provider="faster-whisper")
        self.assertEqual(chunk.status, "failed")
        self.assertEqual(chunk.last_error, "stt model timeout")
        self.assertEqual(job.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(job.last_error, "stt model timeout")
        self.assertEqual(health.status, ProviderHealth.Status.DOWN)
        self.assertEqual(health.failure_count, 1)
        self.assertGreater(health.circuit_open_until, timezone.now())

    def test_llm_failure_marks_provider_down_and_job_dead_letter(self):
        job = self.make_job(job_type="llm.generate", provider="ollama", input={"prompt": "Summarize"})
        result = Mock(ok=False, data={}, error="ollama connection refused")

        with patch("core.tasks.OllamaProvider") as provider_cls:
            provider_cls.return_value.generate.return_value = result
            with self.assertRaises(RuntimeError):
                generate_with_ollama(str(job.id))

        job.refresh_from_db()
        health = ProviderHealth.objects.get(provider="ollama")
        self.assertEqual(job.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(job.last_error, "ollama connection refused")
        self.assertEqual(health.status, ProviderHealth.Status.DOWN)
        self.assertEqual(health.failure_count, 1)
        self.assertGreater(health.circuit_open_until, timezone.now())

    def test_search_failure_marks_provider_down_and_job_dead_letter(self):
        job = self.make_job(job_type="research.search", provider="searxng", input={"query": "cpu whisper"})
        result = Mock(ok=False, data={}, error="searxng timeout")

        with patch("core.tasks.SearxngProvider") as provider_cls:
            provider_cls.return_value.search.return_value = result
            with self.assertRaises(RuntimeError):
                run_searxng_search(str(job.id))

        job.refresh_from_db()
        health = ProviderHealth.objects.get(provider="searxng")
        self.assertEqual(job.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(job.last_error, "searxng timeout")
        self.assertEqual(health.status, ProviderHealth.Status.DOWN)
        self.assertEqual(health.failure_count, 1)
        self.assertGreater(health.circuit_open_until, timezone.now())

    def test_provider_recovery_resets_health_after_successful_mocked_calls(self):
        ProviderHealth.objects.create(provider="ollama", status=ProviderHealth.Status.DEGRADED, failure_count=2, last_error="old llm error")
        ProviderHealth.objects.create(provider="searxng", status=ProviderHealth.Status.DEGRADED, failure_count=2, last_error="old search error")
        llm_job = self.make_job(job_type="llm.generate", provider="ollama", input={"prompt": "Recover"})
        search_job = self.make_job(job_type="research.search", provider="searxng", input={"query": "recovery"})

        with patch("core.tasks.OllamaProvider") as ollama_cls, patch("core.tasks.SearxngProvider") as searxng_cls:
            ollama_cls.return_value.generate.return_value = Mock(ok=True, data={"text": "ok", "model": "qwen3:1.7b"}, error="")
            searxng_cls.return_value.search.return_value = Mock(ok=True, data={"results": [], "result_count": 0, "query": "recovery"}, error="")
            generate_with_ollama(str(llm_job.id))
            run_searxng_search(str(search_job.id))

        llm_job.refresh_from_db()
        search_job.refresh_from_db()
        ollama = ProviderHealth.objects.get(provider="ollama")
        searxng = ProviderHealth.objects.get(provider="searxng")
        self.assertEqual(llm_job.status, JobRun.Status.SUCCEEDED)
        self.assertEqual(search_job.status, JobRun.Status.SUCCEEDED)
        self.assertEqual(ollama.status, ProviderHealth.Status.OK)
        self.assertEqual(searxng.status, ProviderHealth.Status.OK)
        self.assertEqual(ollama.failure_count, 0)
        self.assertEqual(searxng.failure_count, 0)
        self.assertIsNone(ollama.circuit_open_until)
        self.assertIsNone(searxng.circuit_open_until)
        self.assertEqual(ollama.last_error, "")
        self.assertEqual(searxng.last_error, "")

    def test_stt_recovery_records_ok_after_successful_mocked_call(self):
        ProviderHealth.objects.create(provider="faster-whisper", status=ProviderHealth.Status.DEGRADED, failure_count=2, last_error="old stt error")
        chunk = AudioChunk.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            storage_path="/tmp/provider-recovery-success.wav",
            start_ms=1000,
            end_ms=6000,
        )
        job = self.make_job(job_type="stt.transcribe", provider="faster-whisper", input={"audio_chunk_id": str(chunk.id)})

        with patch("core.tasks.FasterWhisperProvider") as provider_cls:
            provider_cls.return_value.transcribe_chunk.return_value = ProviderResult(
                True,
                {
                    "text": "provider recovered",
                    "language": "en",
                    "language_probability": 0.98,
                    "segments": [{"start": 0.0, "end": 2.0, "text": "provider recovered"}],
                },
            )
            transcribe_audio_chunk(str(chunk.id), str(job.id))

        chunk.refresh_from_db()
        job.refresh_from_db()
        health = ProviderHealth.objects.get(provider="faster-whisper")
        self.assertEqual(chunk.status, "transcribed")
        self.assertEqual(job.status, JobRun.Status.SUCCEEDED)
        self.assertEqual(TranscriptSegment.objects.get(meeting=self.meeting).text, "provider recovered")
        self.assertEqual(health.status, ProviderHealth.Status.OK)
        self.assertEqual(health.failure_count, 0)
        self.assertIsNone(health.circuit_open_until)
        self.assertEqual(health.last_error, "")

    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "ok", "latency_ms": 1})
    def test_status_endpoint_surfaces_degraded_and_recovered_providers(self, _redis, _worker):
        ProviderHealth.objects.create(provider="faster-whisper", status=ProviderHealth.Status.OK, failure_count=0)
        ProviderHealth.objects.create(provider="ollama", status=ProviderHealth.Status.DEGRADED, failure_count=1, last_error="recent llm error")
        ProviderHealth.objects.create(provider="searxng", status=ProviderHealth.Status.OK, failure_count=0)
        ProviderHealth.objects.create(provider="embedding", status=ProviderHealth.Status.OK, failure_count=0)
        ProviderHealth.objects.create(provider="artifacts", status=ProviderHealth.Status.OK, failure_count=0)
        ProviderHealth.objects.create(provider="agno", status=ProviderHealth.Status.OK, failure_count=0)

        degraded = self.client.get("/api/status/")

        self.assertEqual(degraded.status_code, 200)
        degraded_body = degraded.json()
        self.assertEqual(degraded_body["status"], "degraded")
        self.assertEqual(degraded_body["readiness"]["providers"]["status"], "degraded")
        self.assertEqual(degraded_body["readiness"]["providers"]["degraded"], ["ollama"])
        providers = {item["provider"]: item for item in degraded_body["providers"]}
        self.assertEqual(providers["ollama"]["status"], ProviderHealth.Status.DEGRADED)
        self.assertEqual(providers["ollama"]["failure_count"], 1)
        self.assertTrue(providers["ollama"]["has_error"])

        ProviderHealth.objects.filter(provider="ollama").update(status=ProviderHealth.Status.OK, failure_count=0, last_error="", circuit_open_until=None)
        recovered = self.client.get("/api/status/")

        self.assertEqual(recovered.status_code, 200)
        recovered_body = recovered.json()
        self.assertEqual(recovered_body["readiness"]["providers"]["status"], "ok")
        self.assertEqual(recovered_body["readiness"]["providers"]["degraded"], [])
        recovered_providers = {item["provider"]: item for item in recovered_body["providers"]}
        self.assertEqual(recovered_providers["ollama"]["status"], ProviderHealth.Status.OK)
        self.assertFalse(recovered_providers["ollama"]["has_error"])
