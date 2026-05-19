import { describe, expect, it } from "vitest";
import { convertAiSceneToCanvasScene, mergeAiSceneIntoCanvas } from "./aiSceneToCanvas";

const validScene = {
  title: "Action plan",
  metadata: { promptId: "prompt-1" },
  elements: [
    { id: "goal", type: "rectangle", x: 100, y: 80, width: 180, height: 72, text: "Goal" },
    { id: "review", type: "diamond", x: 360, y: 80, width: 118, height: 118, label: "Review?" },
    { id: "owner", type: "ellipse", x: 100, y: 240, text: "Owner" },
    { id: "note", type: "text", x: 360, y: 260, text: "Follow up" },
    { id: "flow", type: "arrow", x: 280, y: 116, width: 90, height: 20, label: "next" },
  ],
};

describe("convertAiSceneToCanvasScene", () => {
  it("validates bounded AI scene JSON and renders editable canvas objects", () => {
    const result = convertAiSceneToCanvasScene(validScene);

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.elementCount).toBe(5);
    expect(result.scene.khanect).toEqual(expect.objectContaining({ aiScene: expect.objectContaining({ title: "Action plan", elementCount: 5 }) }));
    expect(result.scene.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "khanect-ai-goal", type: "rectangle", customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "ai_scene", aiSceneId: "goal" }) }) }),
      expect.objectContaining({ type: "diamond" }),
      expect.objectContaining({ type: "ellipse" }),
      expect.objectContaining({ type: "text", text: "Follow up" }),
      expect.objectContaining({ type: "arrow", endArrowhead: "arrow" }),
      expect.objectContaining({ type: "text", text: "next" }),
    ]));
  });

  it("renders known semantic library icons as editable AI scene library items", () => {
    const result = convertAiSceneToCanvasScene({
      title: "Architecture",
      elements: [{ id: "api-service", type: "library_icon", semanticName: "api", x: 100, y: 120 }],
    });

    if (!result.ok) throw new Error(result.error);
    expect(result.warnings).toEqual([]);
    expect(result.scene.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: expect.stringContaining("khanect-ai-api-service"),
        customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "ai_scene", semanticName: "api", libraryItemId: "api" }) }),
      }),
    ]));
  });

  it("falls missing semantic library icons back to safe labeled shapes", () => {
    const result = convertAiSceneToCanvasScene({
      title: "Architecture",
      elements: [{ id: "mystery", type: "library_icon", semanticName: "gpu_cluster", x: 100, y: 120 }],
    });

    if (!result.ok) throw new Error(result.error);
    expect(result.warnings[0]).toContain("Missing library icon");
    expect(result.scene.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "rectangle", customData: expect.objectContaining({ khanect: expect.objectContaining({ missingLibraryIcon: "gpu_cluster" }) }) }),
      expect.objectContaining({ type: "text", text: "Missing: gpu_cluster" }),
    ]));
  });

  it("rejects invalid AI scene JSON without returning a scene", () => {
    const result = convertAiSceneToCanvasScene({ elements: [{ type: "image", x: 0, y: 0 }] });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toContain("type must be one of");
  });

  it("rejects unbounded element counts", () => {
    const result = convertAiSceneToCanvasScene({ elements: Array.from({ length: 51 }, (_, index) => ({ type: "text", x: index, y: index, text: "x" })) });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toContain("at most 50 elements");
  });

  it("rejects line and arrow vectors outside signed safe bounds", () => {
    const result = convertAiSceneToCanvasScene({ elements: [{ type: "arrow", x: 0, y: 0, width: 5000, height: -5000 }] });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toContain("between -1200 and 1200");
  });

  it("rejects duplicate normalized AI element ids", () => {
    const result = convertAiSceneToCanvasScene({
      elements: [
        { id: "Task One", type: "rectangle", x: 0, y: 0 },
        { id: "task-one", type: "text", x: 10, y: 10, text: "duplicate" },
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toContain("duplicates another AI scene element id: task-one");
  });

  it("merges generated AI elements while preserving manual and Mermaid scene data", () => {
    const result = convertAiSceneToCanvasScene(validScene);
    if (!result.ok) throw new Error(result.error);

    const merged = mergeAiSceneIntoCanvas({
      elements: [
        { id: "manual-note", type: "text", text: "Manual" },
        { id: "mermaid-node", type: "rectangle", customData: { khanect: { source: "mermaid" } } },
        { id: "old-ai", type: "rectangle", customData: { khanect: { source: "ai_scene" } } },
      ],
      appState: { zoom: { value: 2 } },
      files: { file1: { id: "file1" } },
      khanect: { mermaid: { source: "flowchart TD\nA" } },
    }, result.scene);

    expect(merged.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "manual-note" }),
      expect.objectContaining({ id: "mermaid-node" }),
      expect.objectContaining({ id: "khanect-ai-goal" }),
    ]));
    expect(merged.elements).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: "old-ai" })]));
    expect(merged.appState).toEqual(expect.objectContaining({ zoom: { value: 2 }, gridModeEnabled: true }));
    expect(merged.files).toEqual(expect.objectContaining({ file1: { id: "file1" } }));
    expect(merged.khanect).toEqual(expect.objectContaining({ mermaid: expect.any(Object), aiScene: expect.any(Object) }));
  });
});
