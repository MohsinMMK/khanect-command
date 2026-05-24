from __future__ import annotations

import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from core.models import ActionItem, ContextChunk, GeneratedArtifact, JobRun, Meeting, UploadedContext, Workspace


class AuthWorkspaceTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user_a = User.objects.create_user(username="alice", password="pass-a", email="alice@example.com")
        self.user_b = User.objects.create_user(username="bob", password="pass-b", email="bob@example.com")
        self.workspace_a = Workspace.objects.create(owner=self.user_a, name="Alice Workspace", slug="alice-workspace")
        self.workspace_b = Workspace.objects.create(owner=self.user_b, name="Bob Workspace", slug="bob-workspace")
        self.client = Client(HTTP_HOST="localhost")

    def post_json(self, path, payload, **headers):
        return self.client.post(path, data=json.dumps(payload), content_type="application/json", **headers)

    def login_alice(self):
        self.client.login(username="alice", password="pass-a")
        self.client.post(f"/api/workspaces/{self.workspace_a.id}/switch/")

    def test_session_login_logout_flow(self):
        anonymous = self.client.get("/api/auth/session/")
        self.assertEqual(anonymous.status_code, 200)
        self.assertFalse(anonymous.json()["authenticated"])

        login = self.post_json("/api/auth/login/", {"username": "alice", "password": "pass-a"})
        self.assertEqual(login.status_code, 200)
        data = login.json()
        self.assertTrue(data["authenticated"])
        self.assertEqual(data["user"]["username"], "alice")
        self.assertEqual(data["active_workspace"]["id"], str(self.workspace_a.id))

        logout = self.post_json("/api/auth/logout/", {})
        self.assertEqual(logout.status_code, 200)
        self.assertFalse(logout.json()["authenticated"])

    def test_login_requires_csrf_when_csrf_checks_enabled(self):
        client = Client(HTTP_HOST="localhost", enforce_csrf_checks=True)
        rejected = client.post(
            "/api/auth/login/",
            data=json.dumps({"username": "alice", "password": "pass-a"}),
            content_type="application/json",
        )
        self.assertEqual(rejected.status_code, 403)

        csrf = client.get("/api/auth/csrf/")
        token = csrf.cookies["csrftoken"].value
        accepted = client.post(
            "/api/auth/login/",
            data=json.dumps({"username": "alice", "password": "pass-a"}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(accepted.status_code, 200)
        self.assertTrue(accepted.json()["authenticated"])

    def test_anonymous_cannot_read_private_workspace_data(self):
        meeting = Meeting.objects.create(workspace=self.workspace_a, title="Private")
        UploadedContext.objects.create(workspace=self.workspace_a, name="secret.md", mime_type="text/markdown", content="secret")
        for path in [
            "/api/workspaces/",
            f"/api/workspaces/{self.workspace_a.id}/",
            "/api/meetings/",
            f"/api/meetings/{meeting.id}/",
            f"/api/meetings/{meeting.id}/snapshot/",
            "/api/context-uploads/",
            "/api/context-uploads/search/?q=secret",
            "/api/jobs/",
            "/api/provider-health/",
        ]:
            response = self.client.get(path)
            self.assertIn(response.status_code, {401, 403}, path)

    def test_authenticated_user_cannot_access_other_users_private_data(self):
        self.login_alice()
        other_meeting = Meeting.objects.create(workspace=self.workspace_b, title="Bob Meeting")
        other_upload = UploadedContext.objects.create(workspace=self.workspace_b, name="bob.md", mime_type="text/markdown", content="bob secret")
        other_job = JobRun.objects.create(workspace=self.workspace_b, job_type="secret")

        paths = [
            f"/api/workspaces/{self.workspace_b.id}/",
            f"/api/meetings/{other_meeting.id}/",
            f"/api/meetings/{other_meeting.id}/snapshot/",
            f"/api/context-uploads/{other_upload.id}/",
            f"/api/jobs/{other_job.id}/",
            f"/api/context-uploads/search/?workspace={self.workspace_b.id}&q=bob",
        ]
        for path in paths:
            response = self.client.get(path)
            self.assertEqual(response.status_code, 404, path)

    def test_owned_workspace_search_returns_results_and_preserves_workspace_boundary(self):
        self.login_alice()
        upload = UploadedContext.objects.create(workspace=self.workspace_a, name="alpha.md", mime_type="text/markdown", content="alpha context", status="ready")
        ContextChunk.objects.create(
            workspace=self.workspace_a,
            upload=upload,
            source_type=ContextChunk.SourceType.UPLOADED_CONTEXT,
            source_id=upload.id,
            ordinal=1,
            text="alpha roadmap notes",
            embedding=[1.0] + [0.0] * 383,
        )

        response = self.client.get(f"/api/context-uploads/search/?workspace={self.workspace_a.id}&q=alpha")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["query"], "alpha")
        self.assertEqual(response.json()["results"][0]["source_type"], ContextChunk.SourceType.UPLOADED_CONTEXT)
        self.assertEqual(response.json()["results"][0]["source_id"], str(upload.id))

    def test_workspace_search_rejects_single_character_query(self):
        self.login_alice()

        response = self.client.get("/api/context-uploads/search/?q=a")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["detail"], "q must be at least 2 characters")

    def test_workspace_search_rejects_non_positive_limit(self):
        self.login_alice()

        response = self.client.get("/api/context-uploads/search/?q=alpha&limit=0")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["limit"], "Limit must be greater than 0.")

    def test_workspace_search_rejects_invalid_source_types(self):
        self.login_alice()

        response = self.client.get("/api/context-uploads/search/?q=alpha&source_types=uploaded_context,wrong")

        self.assertEqual(response.status_code, 400)
        self.assertIn("source_types", response.json())

    def test_workspace_search_action_results_include_completion_notes(self):
        self.login_alice()
        meeting = Meeting.objects.create(workspace=self.workspace_a, title="Alpha Meeting")
        item = ActionItem.objects.create(
            workspace=self.workspace_a,
            meeting=meeting,
            title="Close loop",
            metadata={"completion_notes": "Shared with team."},
        )
        ContextChunk.objects.create(
            workspace=self.workspace_a,
            meeting=meeting,
            source_type=ContextChunk.SourceType.ACTION_ITEM,
            source_id=item.id,
            ordinal=1,
            text="close loop with team",
            embedding=[1.0] + [0.0] * 383,
        )

        response = self.client.get(f"/api/context-uploads/search/?workspace={self.workspace_a.id}&q=close")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["results"][0]["metadata"]["completion_notes"], "Shared with team.")

    def test_workspace_list_create_switch_are_owned(self):
        self.client.login(username="alice", password="pass-a")

        list_response = self.client.get("/api/workspaces/")
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual([item["id"] for item in list_response.json()], [str(self.workspace_a.id)])

        create_response = self.post_json("/api/workspaces/", {"name": "Alice Next", "slug": "alice-next"})
        self.assertEqual(create_response.status_code, 201)
        created = Workspace.objects.get(slug="alice-next")
        self.assertEqual(created.owner, self.user_a)

        switch_response = self.client.post(f"/api/workspaces/{created.id}/switch/")
        self.assertEqual(switch_response.status_code, 200)
        self.assertEqual(switch_response.json()["active_workspace"]["id"], str(created.id))

        other_switch = self.client.post(f"/api/workspaces/{self.workspace_b.id}/switch/")
        self.assertEqual(other_switch.status_code, 404)

    def test_writes_use_active_workspace_not_payload_workspace(self):
        self.login_alice()

        meeting_response = self.post_json(
            "/api/meetings/",
            {"title": "Alice Meeting", "workspace": str(self.workspace_b.id)},
        )
        self.assertEqual(meeting_response.status_code, 201)
        meeting = Meeting.objects.get(id=meeting_response.json()["id"])
        self.assertEqual(meeting.workspace, self.workspace_a)

        upload_response = self.post_json(
            "/api/context-uploads/",
            {"name": "note.md", "mime_type": "text/markdown", "content": "hello", "workspace": str(self.workspace_b.id)},
        )
        self.assertEqual(upload_response.status_code, 201)
        upload = UploadedContext.objects.get(id=upload_response.json()["id"])
        self.assertEqual(upload.workspace, self.workspace_a)

        artifact_response = self.post_json(
            "/api/artifacts/",
            {"meeting": str(meeting.id), "kind": "chart", "title": "Chart", "workspace": str(self.workspace_b.id)},
            HTTP_IDEMPOTENCY_KEY="auth-artifact",
        )
        self.assertEqual(artifact_response.status_code, 201)
        artifact = GeneratedArtifact.objects.get(id=artifact_response.json()["id"])
        self.assertEqual(artifact.workspace, self.workspace_a)

    def test_cross_workspace_related_writes_are_rejected(self):
        self.login_alice()
        other_meeting = Meeting.objects.create(workspace=self.workspace_b, title="Bob Meeting")

        segment_response = self.post_json(
            "/api/transcript-segments/",
            {"meeting": str(other_meeting.id), "speaker": "Alice", "text": "No leak"},
            HTTP_IDEMPOTENCY_KEY="auth-cross-segment",
        )
        self.assertEqual(segment_response.status_code, 403)

        artifact_response = self.post_json(
            "/api/artifacts/",
            {"meeting": str(other_meeting.id), "kind": "chart", "title": "No leak"},
            HTTP_IDEMPOTENCY_KEY="auth-cross-artifact",
        )
        self.assertEqual(artifact_response.status_code, 403)

    def test_idempotency_key_replays_same_body_and_rejects_mismatch(self):
        self.login_alice()

        headers = {"HTTP_IDEMPOTENCY_KEY": "phase11-key"}
        first = self.post_json("/api/meetings/", {"title": "Once"}, **headers)
        self.assertEqual(first.status_code, 201)
        first_id = first.json()["id"]
        second = self.post_json("/api/meetings/", {"title": "Once"}, **headers)
        self.assertEqual(second.status_code, 201)
        self.assertEqual(second.json()["id"], first_id)
        self.assertEqual(Meeting.objects.filter(title="Once", workspace=self.workspace_a).count(), 1)

        mismatch = self.post_json("/api/meetings/", {"title": "Different"}, **headers)
        self.assertEqual(mismatch.status_code, 409)

        self.client.logout()
        self.client.login(username="bob", password="pass-b")
        self.client.post(f"/api/workspaces/{self.workspace_b.id}/switch/")
        bob = self.post_json("/api/meetings/", {"title": "Bob Once"}, **headers)
        self.assertEqual(bob.status_code, 201)
        self.assertNotEqual(bob.json()["id"], first_id)
