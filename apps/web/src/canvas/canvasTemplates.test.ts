import { describe, expect, it } from "vitest";
import { CANVAS_TEMPLATES, buildTemplateScene } from "./canvasTemplates";

const expectedTemplates = ["architecture", "flowchart", "swimlane", "roadmap", "decision-tree", "action-board"];

describe("canvas templates", () => {
  it("exposes required template catalog", () => {
    expect(CANVAS_TEMPLATES.map((template) => template.id)).toEqual(expectedTemplates);
  });

  it("inserts editable template objects and attached connectors safely", () => {
    const scene = buildTemplateScene("flowchart", {
      elements: [{ id: "manual-note", type: "text", text: "Manual" }],
      appState: { zoom: { value: 2 } },
      files: { file1: { id: "file1" } },
      khanect: { evidence: { seg: { id: "seg" } } },
    });

    expect(scene.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "manual-note" }),
      expect.objectContaining({ type: "rectangle", customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "template", templateId: "flowchart" }) }) }),
      expect.objectContaining({ type: "diamond", customData: expect.objectContaining({ khanect: expect.objectContaining({ templateNodeId: "decision" }) }) }),
      expect.objectContaining({
        type: "arrow",
        startBinding: expect.objectContaining({ elementId: expect.stringContaining("start") }),
        endBinding: expect.objectContaining({ elementId: expect.stringContaining("process") }),
        endArrowhead: "arrow",
        customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "template", from: "start", to: "process" }) }),
      }),
    ]));
    expect(scene.files).toEqual(expect.objectContaining({ file1: { id: "file1" } }));
    expect(scene.appState).toEqual(expect.objectContaining({ zoom: { value: 2 }, gridModeEnabled: true }));
    expect(scene.khanect).toEqual(expect.objectContaining({ evidence: expect.any(Object), template: expect.objectContaining({ templateId: "flowchart" }) }));
  });
});
