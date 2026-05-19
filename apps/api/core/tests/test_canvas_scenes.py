from __future__ import annotations

import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from core.models import CanvasScene, GeneratedArtifact, Meeting, Workspace


class CanvasSceneApiTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.alice = User.objects.create_user(username="canvas-alice", password="pass")
        self.bob = User.objects.create_user(username="canvas-bob", password="pass")
        self.workspace = Workspace.objects.create(owner=self.alice, name="Canvas", slug="canvas")
        self.other_workspace = Workspace.objects.create(owner=self.bob, name="Other Canvas", slug="other-canvas")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Canvas Meeting")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Other Meeting")
        self.artifact = GeneratedArtifact.objects.create(workspace=self.workspace, meeting=self.meeting, kind="chart", title="Chart")
        self.other_artifact = GeneratedArtifact.objects.create(workspace=self.other_workspace, meeting=self.other_meeting, kind="chart", title="Other Chart")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="canvas-alice", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def patch_json(self, path: str, payload: dict):
        return self.client.patch(path, data=json.dumps(payload), content_type="application/json")

    def test_meeting_canvas_scene_get_creates_initial_manual_scene(self):
        response = self.client.get(f"/api/meetings/{self.meeting.id}/canvas-scene/")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["workspace"], str(self.workspace.id))
        self.assertEqual(body["meeting"], str(self.meeting.id))
        self.assertEqual(body["source_type"], CanvasScene.SourceType.MANUAL)
        self.assertEqual(body["scene_json"], {})
        self.assertEqual(body["version"], 1)
        self.assertEqual(body["status"], CanvasScene.Status.READY)
        self.assertEqual(CanvasScene.objects.filter(workspace=self.workspace, meeting=self.meeting).count(), 1)

        replay = self.client.get(f"/api/meetings/{self.meeting.id}/canvas-scene/")
        self.assertEqual(replay.status_code, 200)
        self.assertEqual(replay.json()["id"], body["id"])
        self.assertEqual(CanvasScene.objects.filter(workspace=self.workspace, meeting=self.meeting).count(), 1)

    def test_patch_updates_scene_json_metadata_and_artifact_link(self):
        scene = CanvasScene.objects.create(workspace=self.workspace, meeting=self.meeting)
        payload = {
            "version": scene.version,
            "scene_json": {"elements": [{"id": "rect-1", "type": "rectangle"}], "appState": {"zoom": 1}},
            "source_type": "artifact",
            "source_text": "Artifact source",
            "artifact": str(self.artifact.id),
        }

        response = self.patch_json(f"/api/canvas-scenes/{scene.id}/", payload)

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["version"], 2)
        self.assertEqual(body["scene_json"]["elements"][0]["id"], "rect-1")
        self.assertEqual(body["artifact"], str(self.artifact.id))
        self.assertEqual(body["source_type"], CanvasScene.SourceType.ARTIFACT)
        scene.refresh_from_db()
        self.assertEqual(scene.artifact, self.artifact)
        self.assertEqual(scene.status, CanvasScene.Status.READY)
        self.assertEqual(scene.last_error, "")

    def test_patch_preserves_evidence_refs_in_scene_json(self):
        scene = CanvasScene.objects.create(workspace=self.workspace, meeting=self.meeting)
        payload = {
            "version": scene.version,
            "scene_json": {
                "elements": [
                    {
                        "id": "generated-1",
                        "type": "rectangle",
                        "customData": {
                            "khanect": {
                                "source": "canvas_artifact",
                                "evidenceRefs": [
                                    {"type": "transcript_segment", "id": "segment-1", "meetingId": str(self.meeting.id), "label": "Alex", "snippet": "Decision made", "status": "linked"}
                                ],
                            }
                        },
                    }
                ],
                "khanect": {"evidence": {"version": 1, "refs": {"transcript_segment:segment-1": {"type": "transcript_segment", "id": "segment-1"}}, "generatedObjectIds": ["generated-1"]}},
            },
        }

        response = self.patch_json(f"/api/canvas-scenes/{scene.id}/", payload)

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["scene_json"]["elements"][0]["customData"]["khanect"]["evidenceRefs"][0]["id"], "segment-1")
        self.assertEqual(body["scene_json"]["khanect"]["evidence"]["version"], 1)

    def test_stale_patch_returns_conflict_with_latest_scene_payload(self):
        scene = CanvasScene.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            scene_json={"elements": [{"id": "server"}]},
            version=3,
        )

        response = self.patch_json(
            f"/api/canvas-scenes/{scene.id}/",
            {"version": 2, "scene_json": {"elements": [{"id": "stale"}]}},
        )

        self.assertEqual(response.status_code, 409)
        body = response.json()
        self.assertEqual(body["status"], CanvasScene.Status.CONFLICT)
        self.assertEqual(body["scene"]["version"], 3)
        self.assertEqual(body["scene"]["status"], CanvasScene.Status.CONFLICT)
        scene.refresh_from_db()
        self.assertEqual(scene.scene_json["elements"][0]["id"], "server")
        self.assertEqual(scene.version, 3)

    def test_patch_rejects_invalid_artifact_and_scene_shape(self):
        scene = CanvasScene.objects.create(workspace=self.workspace, meeting=self.meeting)

        bad_artifact = self.patch_json(
            f"/api/canvas-scenes/{scene.id}/",
            {"version": scene.version, "artifact": str(self.other_artifact.id)},
        )
        self.assertEqual(bad_artifact.status_code, 404)

        bad_scene = self.patch_json(
            f"/api/canvas-scenes/{scene.id}/",
            {"version": scene.version, "scene_json": []},
        )
        self.assertEqual(bad_scene.status_code, 400)
        self.assertIn("scene_json", bad_scene.json())

    def test_cross_workspace_scene_access_is_denied(self):
        other_scene = CanvasScene.objects.create(workspace=self.other_workspace, meeting=self.other_meeting)

        get_other_meeting = self.client.get(f"/api/meetings/{self.other_meeting.id}/canvas-scene/")
        patch_other_scene = self.patch_json(
            f"/api/canvas-scenes/{other_scene.id}/",
            {"version": other_scene.version, "scene_json": {"elements": []}},
        )

        self.assertEqual(get_other_meeting.status_code, 404)
        self.assertEqual(patch_other_scene.status_code, 404)
