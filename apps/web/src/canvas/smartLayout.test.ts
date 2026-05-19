import { describe, expect, it } from "vitest";
import { buildTemplateScene } from "./canvasTemplates";
import { autoLayoutCanvasScene, tidyCanvasScene } from "./smartLayout";

const evidenceRefs = [{ type: "transcript_segment", id: "seg-1", snippet: "Keep me" }];

function generatedScene() {
  return {
    elements: [
      { id: "manual-note", type: "text", x: 999, y: 888, customData: { khanect: { source: "manual" } } },
      { id: "img", type: "image", x: 10, y: 20, fileId: "file-1", customData: { khanect: { source: "image_upload", fileName: "diagram.png" } } },
      { id: "node-b", type: "rectangle", x: 420, y: 260, width: 140, height: 72, customData: { khanect: { source: "ai_scene", aiSceneId: "b", evidenceRefs } }, version: 1 },
      { id: "node-b-label", type: "text", x: 432, y: 282, width: 100, height: 28, customData: { khanect: { source: "ai_scene", aiSceneId: "b", evidenceRefs } }, version: 1 },
      { id: "node-a", type: "ellipse", x: 120, y: 80, width: 120, height: 72, customData: { khanect: { source: "ai_scene", aiSceneId: "a", evidenceRefs } }, version: 1 },
      { id: "node-a-label", type: "text", x: 130, y: 100, width: 100, height: 28, customData: { khanect: { source: "ai_scene", aiSceneId: "a", evidenceRefs } }, version: 1 },
    ],
    appState: { zoom: { value: 2 } },
    files: { "file-1": { id: "file-1" } },
    khanect: { evidence: { "seg-1": { id: "seg-1" } } },
  };
}

describe("smart layout scene operations", () => {
  it("auto-layouts generated shapes left-to-right while preserving manual image metadata", () => {
    const scene = generatedScene();
    const result = autoLayoutCanvasScene(scene, "left-to-right");

    expect(result.changed).toBe(true);
    expect(result.scene.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "node-a", x: 120, y: 120, customData: expect.objectContaining({ khanect: expect.objectContaining({ evidenceRefs }) }) }),
      expect.objectContaining({ id: "node-b", x: 340, y: 120, customData: expect.objectContaining({ khanect: expect.objectContaining({ evidenceRefs }) }) }),
      expect.objectContaining({ id: "manual-note", x: 999, y: 888 }),
      expect.objectContaining({ id: "img", x: 10, y: 20, customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "image_upload" }) }) }),
    ]));
    expect(result.scene.files).toEqual(scene.files);
    expect(result.scene.appState).toEqual(scene.appState);
    expect(result.scene.khanect).toEqual(expect.objectContaining({ evidence: scene.khanect.evidence, smartLayout: expect.objectContaining({ operation: "left-to-right" }) }));
  });

  it("auto-layouts generated shapes top-down deterministically", () => {
    const result = autoLayoutCanvasScene(generatedScene(), "top-down");

    expect(result.scene.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "node-a", x: 120, y: 120 }),
      expect.objectContaining({ id: "node-b", x: 120, y: 270 }),
    ]));
  });

  it("tidies generated spacing without deleting content", () => {
    const scene = generatedScene();
    const result = tidyCanvasScene(scene);

    expect(result.scene.elements).toHaveLength(scene.elements.length);
    expect(result.scene.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "node-a", x: 120, y: 120 }),
      expect.objectContaining({ id: "node-b", x: 340, y: 264 }),
      expect.objectContaining({ id: "node-b-label", x: 352, y: 286 }),
    ]));
  });

  it("recomputes template connector geometry after endpoint layout moves", () => {
    const templated = buildTemplateScene("flowchart", null);
    const result = autoLayoutCanvasScene(templated, "top-down");
    const elements = result.scene.elements as Record<string, unknown>[];
    const arrow = elements.find((element) => element.type === "arrow" && JSON.stringify(element.customData).includes('"from":"start"'));
    const startId = (arrow?.startBinding as Record<string, unknown> | undefined)?.elementId;
    const endId = (arrow?.endBinding as Record<string, unknown> | undefined)?.elementId;
    const start = elements.find((element) => element.id === startId);
    const end = elements.find((element) => element.id === endId);

    expect(arrow).toBeTruthy();
    expect(start).toBeTruthy();
    expect(end).toBeTruthy();
    expect(arrow?.x).toBe(Number(start?.x) + Number(start?.width) / 2);
    expect(arrow?.y).toBe(Number(start?.y) + Number(start?.height) / 2);
    expect(arrow?.width).toBe(Number(end?.x) + Number(end?.width) / 2 - Number(arrow?.x));
    expect(arrow?.height).toBe(Number(end?.y) + Number(end?.height) / 2 - Number(arrow?.y));
    expect(arrow?.points).toEqual([[0, 0], [arrow?.width, arrow?.height]]);
  });

  it("returns safe no-op when no generated diagram objects exist", () => {
    const scene = { elements: [{ id: "manual", type: "rectangle", x: 10, y: 20 }], files: { a: { id: "a" } } };
    const result = autoLayoutCanvasScene(scene, "left-to-right");

    expect(result.changed).toBe(false);
    expect(result.scene).toBe(scene);
    expect(result.message).toContain("No generated diagram objects");
  });
});
