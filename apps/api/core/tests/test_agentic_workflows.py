from django.contrib.auth import get_user_model
from django.test import TestCase
from unittest.mock import patch

from core.models import ApprovalRequest, Meeting, MeetingCommand, MemoryProposal, ToolCall, WorkflowRun, Workspace
from core.services import request_agentic_workflow
from core.tasks import process_meeting_command, run_agentic_workflow


class AgenticWorkflowTests(TestCase):
    def setUp(self):
        user_model = get_user_model()
        self.user = user_model.objects.create_user(username="agent-user", password="pass")
        self.other_user = user_model.objects.create_user(username="agent-other", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Agentic", slug="agentic")
        self.other_workspace = Workspace.objects.create(owner=self.other_user, name="Other", slug="other-agentic")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="War Room")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Foreign")
        self.client.login(username="agent-user", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def test_start_endpoint_creates_agentic_job_and_workflow(self):
        with patch("core.tasks.run_agentic_workflow.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                response = self.client.post(
                    f"/api/meetings/{self.meeting.id}/agentic-workflows/",
                    {"workflow_type": "war_room", "prompt": "Should we launch public beta?"},
                    content_type="application/json",
                    HTTP_IDEMPOTENCY_KEY="agentic-happy",
                )

        self.assertEqual(response.status_code, 202)
        body = response.json()
        workflow = WorkflowRun.objects.get(id=body["id"])
        self.assertEqual(workflow.workspace, self.workspace)
        self.assertEqual(workflow.meeting, self.meeting)
        self.assertEqual(workflow.workflow_type, "war_room")
        self.assertEqual(workflow.status, "queued")
        self.assertEqual(workflow.job.job_type, "agentic.war_room")
        self.assertEqual(workflow.metadata["prompt"], "Should we launch public beta?")
        apply_async.assert_called_once_with(args=[str(workflow.id)], queue="llm")

        snapshot = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/").json()
        self.assertEqual(snapshot["workflow_runs"][0]["id"], str(workflow.id))
        self.assertIn("agent_activity", snapshot)
        self.assertIn("approval_requests", snapshot)
        self.assertIn("memory_proposals", snapshot)
        self.assertIn("simulation_outputs", snapshot)

    def test_war_room_task_persists_team_steps_approvals_memory_and_simulation(self):
        with patch("core.tasks.run_agentic_workflow.apply_async"):
            workflow = request_agentic_workflow(
                workspace=self.workspace,
                meeting=self.meeting,
                workflow_type="war_room",
                prompt="Should we launch public beta?",
                options={"stakeholders": ["security", "customer"]},
            )

        output = run_agentic_workflow(str(workflow.id))

        workflow.refresh_from_db()
        self.assertEqual(workflow.status, "paused_for_approval")
        self.assertEqual(workflow.job.status, "succeeded")
        self.assertEqual(output["status"], "paused_for_approval")
        self.assertEqual(ToolCall.objects.filter(workflow=workflow).count(), 6)
        self.assertTrue(ToolCall.objects.filter(workflow=workflow, tool_name="skeptic.contradiction_radar", status="succeeded").exists())
        self.assertTrue(ApprovalRequest.objects.filter(workflow=workflow, action_type="save_memory", status="pending").exists())
        self.assertTrue(MemoryProposal.objects.filter(workflow=workflow, status="pending").exists())
        self.assertIn("scenarios", workflow.metadata["simulation_outputs"][0])

    def test_war_room_task_is_idempotent_after_duplicate_delivery(self):
        with patch("core.tasks.run_agentic_workflow.apply_async"):
            workflow = request_agentic_workflow(
                workspace=self.workspace,
                meeting=self.meeting,
                workflow_type="war_room",
                prompt="Should we launch public beta?",
            )

        first = run_agentic_workflow(str(workflow.id))
        second = run_agentic_workflow(str(workflow.id))

        workflow.refresh_from_db()
        self.assertEqual(first["workflow_run_id"], second["workflow_run_id"])
        self.assertEqual(second["status"], "paused_for_approval")
        self.assertEqual(workflow.status, "paused_for_approval")
        self.assertEqual(ToolCall.objects.filter(workflow=workflow).count(), 6)
        self.assertEqual(ApprovalRequest.objects.filter(workflow=workflow).count(), 1)
        self.assertEqual(MemoryProposal.objects.filter(workflow=workflow).count(), 1)
        self.assertEqual(workflow.job.attempts, 1)

    def test_approval_reject_updates_request_and_keeps_memory_pending(self):
        with patch("core.tasks.run_agentic_workflow.apply_async"):
            workflow = request_agentic_workflow(
                workspace=self.workspace,
                meeting=self.meeting,
                workflow_type="war_room",
                prompt="Remember launch risk.",
            )
        run_agentic_workflow(str(workflow.id))
        approval = ApprovalRequest.objects.filter(workflow=workflow, status="pending").first()
        proposal = MemoryProposal.objects.get(approval=approval)

        response = self.client.post(
            f"/api/approvals/{approval.id}/resolve/",
            {"decision": "rejected", "reason": "Too speculative."},
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        approval.refresh_from_db()
        proposal.refresh_from_db()
        self.assertEqual(approval.status, "rejected")
        self.assertEqual(approval.decision_reason, "Too speculative.")
        self.assertEqual(proposal.status, "rejected")
        self.assertFalse(proposal.approved_at)

    def test_cross_workspace_workflow_and_approval_are_denied(self):
        other_workflow = WorkflowRun.objects.create(
            workspace=self.other_workspace,
            meeting=self.other_meeting,
            workflow_type="war_room",
            status="paused_for_approval",
        )
        approval = ApprovalRequest.objects.create(
            workspace=self.other_workspace,
            meeting=self.other_meeting,
            workflow=other_workflow,
            action_type="save_memory",
            title="Foreign",
            payload={"fact": "hidden"},
        )

        detail = self.client.get(f"/api/meetings/{self.other_meeting.id}/agentic-workflows/{other_workflow.id}/")
        resolve = self.client.post(
            f"/api/approvals/{approval.id}/resolve/",
            {"decision": "approved", "reason": "no"},
            content_type="application/json",
        )

        self.assertEqual(detail.status_code, 404)
        self.assertEqual(resolve.status_code, 404)

    def test_typed_command_can_start_war_room_workflow(self):
        command = MeetingCommand.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            command_text="start war room for public beta launch",
            status=MeetingCommand.Status.QUEUED,
        )

        with patch("core.tasks.run_agentic_workflow.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                output = process_meeting_command(str(command.id))

        command.refresh_from_db()
        workflow = WorkflowRun.objects.get(id=command.result["workflow_run_id"])
        self.assertEqual(command.command_type, MeetingCommand.CommandType.AGENTIC_WORKFLOW)
        self.assertEqual(command.status, MeetingCommand.Status.COMPLETED)
        self.assertEqual(workflow.workflow_type, "war_room")
        self.assertEqual(output["command"]["result_text"], "Agent War Room workflow queued.")
        apply_async.assert_called_once_with(args=[str(workflow.id)], queue="llm")
