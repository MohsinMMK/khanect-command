from __future__ import annotations

import json
import tempfile
from pathlib import Path
from unittest.mock import Mock, patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings

from core.models import (
    ActionItem,
    ContextChunk,
    GeneratedArtifact,
    JobRun,
    Meeting,
    ResearchTask,
    TranscriptSegment,
    UploadedContext,
    Workspace,
    WorkspaceMembership,
)
from core.services import create_action_item, create_meeting_decision, create_transcript_segment, ingest_context, request_research_search, retrieve_context
from core.tasks import generate_artifact, run_searxng_search


class PrdKnowledgeLayerTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="knowledge-user", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Knowledge", slug="knowledge")

    @override_settings(EMBEDDINGS_ENABLED=True)
    @patch("core.services.embed_texts")
    def test_context_ingestion_embeds_chunks_and_generates_pre_meeting_brief(self, embed_texts):
        embed_texts.return_value = [[0.1] * 384]
        upload = UploadedContext.objects.create(
            workspace=self.workspace,
            name="Agenda",
            mime_type="text/markdown",
            content="# Agenda\nDiscuss CPU launch readiness.\n\nDecision needed on beta scope.",
        )

        count = ingest_context(upload)

        upload.refresh_from_db()
        chunks = list(ContextChunk.objects.filter(upload=upload).order_by("ordinal"))
        self.assertEqual(count, 1)
        self.assertEqual(len(chunks), 1)
        self.assertEqual(list(chunks[0].embedding), [0.1] * 384)
        self.assertEqual(upload.status, "ready")
        self.assertEqual(upload.brief_status, "ready")
        self.assertIn("Agenda", upload.pre_meeting_brief)
        self.assertIn("CPU launch readiness", upload.pre_meeting_brief)

    @override_settings(EMBEDDINGS_ENABLED=True)
    @patch("core.services.embed_query")
    def test_retrieve_context_uses_vector_search_when_query_embedding_is_available(self, embed_query):
        embed_query.return_value = [1.0] + [0.0] * 383
        upload = UploadedContext.objects.create(workspace=self.workspace, name="Notes", mime_type="text/plain", status="ready")
        meeting_one = Meeting.objects.create(workspace=self.workspace, title="Launch")
        meeting_two = Meeting.objects.create(workspace=self.workspace, title="Ops")
        ContextChunk.objects.create(
            workspace=self.workspace,
            upload=upload,
            source_type=ContextChunk.SourceType.UPLOADED_CONTEXT,
            source_id=upload.id,
            ordinal=1,
            text="pricing and launch details",
            embedding=[1.0] + [0.0] * 383,
        )
        TranscriptSegment.objects.create(workspace=self.workspace, meeting=meeting_one, speaker="Ada", text="launch pricing follow-up")
        ContextChunk.objects.create(
            workspace=self.workspace,
            meeting=meeting_one,
            source_type=ContextChunk.SourceType.TRANSCRIPT_SEGMENT,
            source_id=TranscriptSegment.objects.get(meeting=meeting_one).id,
            ordinal=1,
            text="launch pricing follow-up",
            embedding=[0.9] + [0.0] * 383,
        )
        action = ActionItem.objects.create(workspace=self.workspace, meeting=meeting_two, title="Hiring plan")
        ContextChunk.objects.create(
            workspace=self.workspace,
            meeting=meeting_two,
            source_type=ContextChunk.SourceType.ACTION_ITEM,
            source_id=action.id,
            ordinal=1,
            text="unrelated hiring details",
            embedding=[0.0, 1.0] + [0.0] * 382,
        )

        results = retrieve_context(self.workspace, "launch pricing", limit=2)

        embed_query.assert_called_once_with("launch pricing")
        self.assertEqual(results[0]["method"], "vector")
        self.assertIn(results[0]["source_type"], {ContextChunk.SourceType.UPLOADED_CONTEXT, ContextChunk.SourceType.TRANSCRIPT_SEGMENT})
        self.assertIn("distance", results[0])
        self.assertIn("explain", results[0])
        self.assertIn("meeting_title", results[1])

    @override_settings(EMBEDDINGS_ENABLED=False)
    def test_retrieve_context_keyword_fallback_returns_enriched_mixed_source_results(self):
        meeting = Meeting.objects.create(workspace=self.workspace, title="Delivery")
        create_transcript_segment(workspace=self.workspace, meeting=meeting, speaker="Ada", text="cpu budget risk review")
        create_meeting_decision(workspace=self.workspace, meeting=meeting, title="Keep CPU budget", description="Hold line on CPU budget")
        create_action_item(workspace=self.workspace, meeting=meeting, title="Document CPU budget", description="Share CPU budget note")

        results = retrieve_context(self.workspace, "cpu budget", limit=5)

        self.assertTrue(any(item["source_type"] == ContextChunk.SourceType.TRANSCRIPT_SEGMENT for item in results))
        self.assertTrue(any(item["source_type"] == ContextChunk.SourceType.DECISION for item in results))
        self.assertTrue(any(item["source_type"] == ContextChunk.SourceType.ACTION_ITEM for item in results))
        self.assertTrue(all(item["method"] == "keyword_fallback" for item in results))
        self.assertTrue(all("explain" in item for item in results))
        self.assertTrue(any(item["meeting_id"] == str(meeting.id) for item in results))

    @override_settings(EMBEDDINGS_ENABLED=False)
    def test_retrieve_context_keyword_fallback_matches_two_character_terms(self):
        meeting = Meeting.objects.create(workspace=self.workspace, title="AI Review")
        create_action_item(workspace=self.workspace, meeting=meeting, title="Share AI notes", description="AI rollout follow-up")

        results = retrieve_context(self.workspace, "ai", limit=5)

        self.assertTrue(results)
        self.assertTrue(all(item["method"] == "keyword_fallback" for item in results))
        self.assertTrue(any(item["source_type"] == ContextChunk.SourceType.ACTION_ITEM for item in results))


class PrdResearchPersistenceTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="research-user", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Research", slug="research")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Research Meeting")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="research-user", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def test_research_request_creates_domain_task_linked_to_job(self):
        with patch("core.tasks.run_searxng_search.apply_async"):
            job = request_research_search(workspace=self.workspace, meeting=self.meeting, query="cpu whisper benchmarks", max_results=2)

        task = ResearchTask.objects.get(job=job)
        self.assertEqual(task.workspace, self.workspace)
        self.assertEqual(task.meeting, self.meeting)
        self.assertEqual(task.query, "cpu whisper benchmarks")
        self.assertEqual(task.trigger_source, ResearchTask.TriggerSource.MANUAL)
        self.assertEqual(task.status, ResearchTask.Status.QUEUED)
        self.assertEqual(job.input["research_task_id"], str(task.id))

    def test_research_task_success_persists_source_aware_results_and_snapshot(self):
        context = UploadedContext.objects.create(
            workspace=self.workspace,
            name="Pre-read",
            mime_type="text/plain",
            content="Launch context",
            status="ready",
            brief_status="ready",
            pre_meeting_brief="Pre-meeting brief for launch context.",
        )
        with patch("core.tasks.run_searxng_search.apply_async"):
            job = request_research_search(workspace=self.workspace, meeting=self.meeting, query="django channels", max_results=2)
        provider_result = Mock(
            ok=True,
            data={
                "query": "django channels",
                "results": [
                    {"title": "Channels docs", "url": "https://channels.readthedocs.io/", "content": "Realtime docs", "source": "docs", "score": 0.9},
                    {"title": "Django docs", "url": "https://docs.djangoproject.com/", "content": "Django", "source": "docs", "score": 0.8},
                ],
                "result_count": 2,
                "status": "ok",
            },
            error="",
        )

        with patch("core.tasks.SearxngProvider") as provider_cls:
            provider_cls.return_value.search.return_value = provider_result
            run_searxng_search(str(job.id))

        task = ResearchTask.objects.get(job=job)
        self.assertEqual(task.status, ResearchTask.Status.READY)
        self.assertEqual(task.results.count(), 2)
        self.assertEqual(task.results.first().url, "https://channels.readthedocs.io/")

        body = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/").json()
        self.assertEqual(body["context_uploads"][0]["id"], str(context.id))
        self.assertEqual(body["context_uploads"][0]["pre_meeting_brief"], "Pre-meeting brief for launch context.")
        self.assertEqual(body["research_tasks"][0]["id"], str(task.id))
        self.assertEqual(body["research_results"][0]["title"], "Channels docs")


class PrdArtifactDownloadTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="artifact-user", password="pass")
        self.other_user = User.objects.create_user(username="artifact-other", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Artifact", slug="artifact")
        self.other_workspace = Workspace.objects.create(owner=self.other_user, name="Other Artifact", slug="other-artifact")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Artifact Meeting")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Other Artifact Meeting")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="artifact-user", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    @override_settings(MEDIA_ROOT=Path(tempfile.gettempdir()) / "khanect-command-test-media")
    def test_pptx_artifact_generates_file_and_download_endpoint_serves_binary(self):
        artifact = GeneratedArtifact.objects.create(workspace=self.workspace, meeting=self.meeting, kind=GeneratedArtifact.Kind.PPTX, title="Deck")
        job = JobRun.objects.create(workspace=self.workspace, job_type="artifact.pptx", provider="local-template", input={"artifact_id": str(artifact.id), "meeting_id": str(self.meeting.id)})

        generate_artifact(str(artifact.id), str(job.id))

        artifact.refresh_from_db()
        self.assertEqual(artifact.status, "ready")
        self.assertTrue(artifact.file_path.endswith(".pptx"))
        self.assertTrue((Path(tempfile.gettempdir()) / "khanect-command-test-media" / artifact.file_path).exists())

        detail = self.client.get(f"/api/artifacts/{artifact.id}/").json()
        self.assertEqual(detail["file_path"], "")
        self.assertTrue(detail["download_url"].endswith(f"/api/artifacts/{artifact.id}/download/"))

        download = self.client.get(f"/api/artifacts/{artifact.id}/download/")
        self.assertEqual(download.status_code, 200)
        self.assertEqual(download["Content-Type"], "application/vnd.openxmlformats-officedocument.presentationml.presentation")
        self.assertIn("attachment", download["Content-Disposition"])

    def test_artifact_download_rejects_cross_workspace_file(self):
        artifact = GeneratedArtifact.objects.create(workspace=self.other_workspace, meeting=self.other_meeting, kind=GeneratedArtifact.Kind.PPTX, title="Nope", file_path="D:/tmp/nope.pptx", status="ready")

        response = self.client.get(f"/api/artifacts/{artifact.id}/download/")

        self.assertEqual(response.status_code, 404)


class PrdWorkspaceMembershipTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.owner = User.objects.create_user(username="owner-user", password="pass")
        self.member = User.objects.create_user(username="member-user", password="pass")
        self.outsider = User.objects.create_user(username="outsider-user", password="pass")
        self.workspace = Workspace.objects.create(owner=self.owner, name="Team", slug="team")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Shared Meeting")

    def test_workspace_member_can_access_meetings_but_cannot_manage_ai_provider(self):
        WorkspaceMembership.objects.create(workspace=self.workspace, user=self.member, role=WorkspaceMembership.Role.MEMBER)
        client = Client(HTTP_HOST="localhost")
        client.login(username="member-user", password="pass")

        workspaces = client.get("/api/workspaces/")
        self.assertEqual(workspaces.status_code, 200)
        self.assertEqual(workspaces.json()[0]["id"], str(self.workspace.id))

        meetings = client.get("/api/meetings/")
        self.assertEqual(meetings.status_code, 200)
        self.assertEqual(meetings.json()[0]["id"], str(self.meeting.id))

        provider = client.post(
            f"/api/workspaces/{self.workspace.id}/ai-provider/",
            data=json.dumps({"provider": "ollama"}),
            content_type="application/json",
        )
        self.assertEqual(provider.status_code, 403)

    def test_workspace_outsider_cannot_access_member_workspace(self):
        client = Client(HTTP_HOST="localhost")
        client.login(username="outsider-user", password="pass")

        self.assertEqual(client.get("/api/workspaces/").json(), [])
        self.assertEqual(client.get(f"/api/meetings/{self.meeting.id}/snapshot/").status_code, 404)
