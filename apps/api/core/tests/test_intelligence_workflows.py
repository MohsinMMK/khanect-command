from __future__ import annotations

import json
from unittest.mock import Mock, patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings

from core.commands import classify_command
from core.models import (
    ActionItem,
    ContextChunk,
    GeneratedArtifact,
    JobRun,
    Meeting,
    MeetingCommand,
    MeetingDecision,
    MeetingSummary,
    OutboxEvent,
    ProviderHealth,
    TranscriptSegment,
    UploadedContext,
    Workspace,
)
from core.services import create_action_item, create_meeting_decision, create_transcript_segment, request_meeting_command, request_summary_update
from core.summaries import build_summary_prompt, collect_summary_inputs
from core.tasks import process_meeting_command, update_meeting_summary


@override_settings(SUMMARY_TRIGGER_SEGMENT_COUNT=2)
class IntelligenceWorkflowTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="workflow-user", password="pass")
        self.other_user = User.objects.create_user(username="workflow-other", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Workflow", slug="workflow", ai_provider=Workspace.AiProvider.OLLAMA)
        self.other_workspace = Workspace.objects.create(owner=self.other_user, name="Other Workflow", slug="other-workflow")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Workflow Meeting")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Foreign Meeting")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="workflow-user", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def post_json(self, path: str, payload: dict, **extra):
        return self.client.post(path, data=json.dumps(payload), content_type="application/json", **extra)

    def seed_intelligence(self):
        first = TranscriptSegment.objects.create(workspace=self.workspace, meeting=self.meeting, speaker="Alex", text="We need a CPU budget decision.", start_ms=1000)
        second = TranscriptSegment.objects.create(workspace=self.workspace, meeting=self.meeting, speaker="Bea", text="Sam owns the rollout action.", start_ms=2000)
        decision = create_meeting_decision(
            workspace=self.workspace,
            meeting=self.meeting,
            transcript_segment=first,
            title="Keep CPU-only budget",
            description="Use tiny local models until public launch.",
            decided_by="Alex",
        )
        action = create_action_item(
            workspace=self.workspace,
            meeting=self.meeting,
            transcript_segment=second,
            title="Prepare rollout checklist",
            description="Document worker queues and release gate.",
            owner_label="Sam",
        )
        upload = UploadedContext.objects.create(workspace=self.workspace, name="Launch notes", mime_type="text/plain", content="context", status="ready")
        chunk = ContextChunk.objects.create(workspace=self.workspace, upload=upload, ordinal=1, text="CPU budget rollout checklist context")
        return first, second, decision, action, chunk

    def test_summary_prompt_uses_transcript_context_decisions_actions_and_previous_summary(self):
        self.seed_intelligence()
        MeetingSummary.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            status=MeetingSummary.Status.READY,
            source=MeetingSummary.Source.MANUAL,
            revision=1,
            summary_text="Previous summary says provider hardening is done.",
        )
        TranscriptSegment.objects.create(workspace=self.other_workspace, meeting=self.other_meeting, text="Foreign transcript secret.")
        create_meeting_decision(workspace=self.other_workspace, meeting=self.other_meeting, title="Foreign decision", description="Should not leak")
        create_action_item(workspace=self.other_workspace, meeting=self.other_meeting, title="Foreign action", owner_label="Other")
        other_upload = UploadedContext.objects.create(workspace=self.other_workspace, name="Foreign", mime_type="text/plain", content="secret", status="ready")
        ContextChunk.objects.create(workspace=self.other_workspace, upload=other_upload, ordinal=1, text="Foreign context secret")

        inputs = collect_summary_inputs(self.meeting)
        prompt = build_summary_prompt(self.meeting, **inputs)

        self.assertIn("Workflow Meeting", prompt)
        self.assertIn("We need a CPU budget decision.", prompt)
        self.assertIn("Sam owns the rollout action.", prompt)
        self.assertIn("Keep CPU-only budget: Use tiny local models until public launch.", prompt)
        self.assertIn("Prepare rollout checklist (open) owner=Sam", prompt)
        self.assertIn("Previous summary says provider hardening is done.", prompt)
        self.assertIn("CPU budget rollout checklist context", prompt)
        self.assertNotIn("Foreign transcript secret", prompt)
        self.assertNotIn("Foreign decision", prompt)
        self.assertNotIn("Foreign action", prompt)
        self.assertNotIn("Foreign context secret", prompt)

    def test_transcript_threshold_summary_snapshot_contains_intelligence_state(self):
        with patch("core.tasks.update_meeting_summary.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                first = create_transcript_segment(workspace=self.workspace, meeting=self.meeting, speaker="Alex", text="First workflow transcript", start_ms=1000)
                create_meeting_decision(workspace=self.workspace, meeting=self.meeting, transcript_segment=first, title="Decision before threshold")
                create_action_item(workspace=self.workspace, meeting=self.meeting, transcript_segment=first, title="Action before threshold", owner_label="Sam")
                create_transcript_segment(workspace=self.workspace, meeting=self.meeting, speaker="Bea", text="Second workflow transcript", start_ms=2000)

        summary = MeetingSummary.objects.get(meeting=self.meeting)
        self.assertEqual(summary.status, MeetingSummary.Status.QUEUED)
        apply_async.assert_called_once_with(args=[str(summary.id), str(summary.job_id)], queue="llm")

        snapshot = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/")
        self.assertEqual(snapshot.status_code, 200)
        body = snapshot.json()
        self.assertEqual(body["summary"]["id"], str(summary.id))
        self.assertEqual(len(body["decisions"]), 1)
        self.assertEqual(len(body["action_items"]), 1)
        self.assertTrue(any(job["id"] == str(summary.job_id) for job in body["jobs"]))
        event_types = {event["event_type"] for event in body["events"]}
        self.assertTrue({"decision.created", "action_item.created", "meeting.summary.queued"}.issubset(event_types))

    def test_summary_update_success_persists_ready_payload_and_event(self):
        _, _, _, _, chunk = self.seed_intelligence()
        with patch("core.tasks.update_meeting_summary.apply_async"):
            summary = request_summary_update(workspace=self.workspace, meeting=self.meeting, trigger="manual")
        provider_result = Mock(
            ok=True,
            data={
                "text": json.dumps({"summary_text": "Workflow summary ready.", "key_points": ["Decision captured"], "open_questions": ["Need owner?"]}),
                "model": "qwen3:1.7b",
                "status": "ok",
                "status_code": 200,
            },
            error="",
        )

        with patch("core.tasks.OllamaProvider") as provider_cls, patch("core.summaries.retrieve_context") as retrieve_context:
            provider_cls.return_value.generate.return_value = provider_result
            retrieve_context.return_value = [{"id": str(chunk.id), "text": chunk.text, "score": 3}]
            output = update_meeting_summary(str(summary.id), str(summary.job_id))

        summary.refresh_from_db()
        summary.job.refresh_from_db()
        self.assertEqual(summary.status, MeetingSummary.Status.READY)
        self.assertEqual(summary.summary_text, "Workflow summary ready.")
        self.assertEqual(summary.context_refs[0]["id"], str(chunk.id))
        self.assertEqual(summary.job.status, JobRun.Status.SUCCEEDED)
        self.assertEqual(output["summary"]["summary_text"], "Workflow summary ready.")
        self.assertEqual(ProviderHealth.objects.get(provider="ollama").status, ProviderHealth.Status.OK)
        event = OutboxEvent.objects.get(event_type="meeting.summary.updated", payload__summary_id=str(summary.id))
        self.assertEqual(event.payload["summary"]["context_refs"][0]["id"], str(chunk.id))

    def test_command_child_workflows_remain_visible_in_snapshot(self):
        with patch("core.tasks.process_meeting_command.apply_async"):
            summary_command = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="summarize this meeting", source="typed")
            research_command = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="research CPU whisper benchmarks", source="typed")
            artifact_command = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="create mermaid diagram", source="typed")

        with patch("core.tasks.update_meeting_summary.apply_async") as summary_apply, patch("core.tasks.run_searxng_search.apply_async") as search_apply, patch("core.tasks.generate_artifact.apply_async") as artifact_apply:
            with self.captureOnCommitCallbacks(execute=True):
                process_meeting_command(str(summary_command.id), str(summary_command.job_id))
                process_meeting_command(str(research_command.id), str(research_command.job_id))
                process_meeting_command(str(artifact_command.id), str(artifact_command.job_id))

        for command in [summary_command, research_command, artifact_command]:
            command.refresh_from_db()
            self.assertEqual(command.status, MeetingCommand.Status.COMPLETED)
            self.assertEqual(command.source, "typed")
        self.assertEqual(summary_command.command_type, MeetingCommand.CommandType.SUMMARY_REFRESH)
        self.assertEqual(research_command.command_type, MeetingCommand.CommandType.RESEARCH_SEARCH)
        self.assertEqual(artifact_command.command_type, MeetingCommand.CommandType.ARTIFACT_REQUEST)
        self.assertEqual(GeneratedArtifact.objects.get(id=artifact_command.result["artifact_id"]).kind, GeneratedArtifact.Kind.MERMAID)
        summary_apply.assert_called_once()
        search_apply.assert_called_once()
        artifact_apply.assert_called_once()

        snapshot = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/")
        body = snapshot.json()
        command_ids = {item["id"] for item in body["commands"]}
        self.assertTrue({str(summary_command.id), str(research_command.id), str(artifact_command.id)}.issubset(command_ids))
        self.assertTrue(any(job["id"] == research_command.result["job_id"] for job in body["jobs"]))
        self.assertTrue(any(artifact["id"] == artifact_command.result["artifact_id"] for artifact in body["artifacts"]))
        event_types = {event["event_type"] for event in body["events"]}
        self.assertIn("meeting.command.completed", event_types)
        self.assertIn("artifact.queued", event_types)

    def test_unsupported_and_failed_commands_are_honest_and_idempotent(self):
        with patch("core.tasks.process_meeting_command.apply_async"):
            unsupported = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="do magic", source="typed")
            failing = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="research fail", source="typed")

        first = process_meeting_command(str(unsupported.id), str(unsupported.job_id))
        second = process_meeting_command(str(unsupported.id), str(unsupported.job_id))
        self.assertEqual(first["command_id"], second["command_id"])

        with patch("core.tasks.request_research_search", side_effect=RuntimeError("child queue failed")):
            with self.assertRaises(RuntimeError):
                process_meeting_command(str(failing.id), str(failing.job_id))

        unsupported.refresh_from_db()
        failing.refresh_from_db()
        self.assertEqual(unsupported.status, MeetingCommand.Status.UNSUPPORTED)
        self.assertEqual(unsupported.result_text, "No supported command intent detected.")
        self.assertEqual(OutboxEvent.objects.filter(event_type="meeting.command.unsupported", payload__command_id=str(unsupported.id)).count(), 1)
        self.assertEqual(failing.status, MeetingCommand.Status.FAILED)
        self.assertEqual(failing.command_type, MeetingCommand.CommandType.RESEARCH_SEARCH)
        self.assertEqual(failing.error_message, "child queue failed")
        failed = OutboxEvent.objects.get(event_type="meeting.command.failed", payload__command_id=str(failing.id))
        self.assertEqual(failed.payload["command"]["status"], MeetingCommand.Status.FAILED)
        self.assertEqual(failed.payload["error"], "child queue failed")

        snapshot = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/").json()
        by_id = {item["id"]: item for item in snapshot["commands"]}
        self.assertEqual(by_id[str(unsupported.id)]["status"], MeetingCommand.Status.UNSUPPORTED)
        self.assertEqual(by_id[str(unsupported.id)]["result_text"], "No supported command intent detected.")
        self.assertEqual(by_id[str(failing.id)]["status"], MeetingCommand.Status.FAILED)
        self.assertEqual(by_id[str(failing.id)]["command_type"], MeetingCommand.CommandType.RESEARCH_SEARCH)
        self.assertEqual(by_id[str(failing.id)]["error_message"], "child queue failed")

    def test_phase14_snapshot_includes_all_intelligence_workflow_entities(self):
        first, _, decision, action, _ = self.seed_intelligence()
        summary = MeetingSummary.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            status=MeetingSummary.Status.READY,
            source=MeetingSummary.Source.MANUAL,
            revision=1,
            summary_text="Combined snapshot summary.",
        )
        with patch("core.tasks.process_meeting_command.apply_async"):
            command = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="create chart artifact", transcript_segment=first, source="typed")
            other_command = request_meeting_command(workspace=self.other_workspace, meeting=self.other_meeting, command_text="summarize foreign")
        with patch("core.tasks.generate_artifact.apply_async"):
            with self.captureOnCommitCallbacks(execute=True):
                process_meeting_command(str(command.id), str(command.job_id))
        command.refresh_from_db()
        TranscriptSegment.objects.create(workspace=self.other_workspace, meeting=self.other_meeting, text="Foreign snapshot transcript")
        MeetingSummary.objects.create(workspace=self.other_workspace, meeting=self.other_meeting, status=MeetingSummary.Status.READY, summary_text="Foreign summary")

        body = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/").json()
        self.assertEqual(body["segments"][0]["id"], str(first.id))
        self.assertEqual(body["decisions"][0]["id"], str(decision.id))
        self.assertEqual(body["action_items"][0]["id"], str(action.id))
        self.assertEqual(body["summary"]["id"], str(summary.id))
        self.assertTrue(any(item["id"] == str(command.id) for item in body["commands"]))
        self.assertTrue(any(item["id"] == command.result["artifact_id"] for item in body["artifacts"]))
        self.assertTrue(any(item["id"] == str(command.job_id) for item in body["jobs"]))
        event_types = {event["event_type"] for event in body["events"]}
        self.assertTrue({"decision.created", "action_item.created", "meeting.command.completed", "artifact.queued"}.issubset(event_types))
        serialized = json.dumps(body)
        self.assertNotIn(str(other_command.id), serialized)
        self.assertNotIn("Foreign snapshot transcript", serialized)
        self.assertNotIn("Foreign summary", serialized)

    def test_command_router_classifies_supported_and_unsupported_intents(self):
        cases = {
            "recap the meeting": (MeetingCommand.CommandType.SUMMARY_REFRESH, {}),
            "look up CPU whisper benchmarks": (MeetingCommand.CommandType.RESEARCH_SEARCH, {"query": "CPU whisper benchmarks"}),
            "find GPU-free deployment options": (MeetingCommand.CommandType.RESEARCH_SEARCH, {"query": "GPU-free deployment options"}),
            "make a mermaid diagram": (MeetingCommand.CommandType.ARTIFACT_REQUEST, {"kind": GeneratedArtifact.Kind.MERMAID}),
            "create slides for execs": (MeetingCommand.CommandType.ARTIFACT_REQUEST, {"kind": GeneratedArtifact.Kind.PPTX}),
            "": (MeetingCommand.CommandType.UNSUPPORTED, {"reason": "empty command"}),
            "do magic": (MeetingCommand.CommandType.UNSUPPORTED, {"reason": "No supported command intent detected."}),
        }
        for text, (command_type, expected_payload) in cases.items():
            with self.subTest(text=text):
                intent = classify_command(text)
                self.assertEqual(intent.command_type, command_type)
                for key, value in expected_payload.items():
                    self.assertEqual(intent.payload[key], value)
