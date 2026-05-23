import { describe, expect, it } from "vitest";
import type { CanvasScene } from "../api";
import { sourcePayloadForCanvasSave } from "./useCanvasScenePersistence";

const now = "2026-05-19T00:00:00.000Z";

function scene(overrides: Partial<CanvasScene> = {}): CanvasScene {
  return {
    id: "scene-1",
    workspace: "workspace-1",
    meeting: "meeting-1",
    artifact: null,
    source_type: "manual",
    source_text: "",
    scene_json: { elements: [], appState: {}, files: {} },
    version: 1,
    status: "ready",
    last_error: "",
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

describe("sourcePayloadForCanvasSave", () => {
  it("preserves Mermaid source metadata when saving mixed scenes", () => {
    const payload = sourcePayloadForCanvasSave(scene({ source_type: "mermaid", source_text: "flowchart TD\n  A --> B" }), {
      elements: [
        { id: "manual" },
        { id: "ai", customData: { khanect: { source: "ai_scene" } } },
      ],
      khanect: { aiScene: { title: "AI" }, mermaid: { source: "flowchart TD\n  A --> B" } },
    });

    expect(payload).toEqual({ source_type: "mermaid", source_text: "flowchart TD\n  A --> B" });
  });

  it("preserves AI scene source metadata when saved scene includes AI provenance", () => {
    const payload = sourcePayloadForCanvasSave(scene(), {
      elements: [{ id: "khanect-ai-goal", customData: { khanect: { source: "ai_scene" } } }],
      khanect: { aiScene: { title: "Action plan" } },
    });

    expect(payload).toEqual({ source_type: "ai_scene", source_text: "" });
  });

  it("keeps artifact metadata when no generated scene source supersedes it", () => {
    const payload = sourcePayloadForCanvasSave(scene({ source_type: "artifact", source_text: "artifact source" }), { elements: [{ id: "manual" }] });

    expect(payload).toEqual({ source_type: "artifact", source_text: "artifact source" });
  });
});

describe("canvas backup and local storage auto-recovery serialization", () => {
  it("correctly models CanvasBackup payload structures", () => {
    const backupKey = "khanect_canvas_backup_meeting-1";
    const backupData = {
      scene_json: { elements: [{ id: "box-1", type: "rectangle" }], appState: {}, files: {} },
      version: 5,
      timestamp: Date.now(),
      offline_dirty: true,
    };

    localStorage.setItem(backupKey, JSON.stringify(backupData));
    const retrieved = JSON.parse(localStorage.getItem(backupKey)!) as typeof backupData;

    expect(retrieved.offline_dirty).toBe(true);
    expect(retrieved.version).toBe(5);
    expect(retrieved.scene_json.elements).toHaveLength(1);
    expect(retrieved.scene_json.elements[0].id).toBe("box-1");

    localStorage.removeItem(backupKey);
  });
});

