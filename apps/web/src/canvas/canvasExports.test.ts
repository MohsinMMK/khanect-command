import { describe, expect, it, vi } from "vitest";
import { buildNamedFrameScene, buildSlidesMarkdown, buildTechnicalMarkdown, listCanvasFrames } from "./canvasExports";
import type { CanvasSceneJson } from "../api";

describe("canvasExports", () => {
  it("adds named frame metadata while preserving existing scene metadata", () => {
    vi.setSystemTime(new Date("2026-05-20T00:00:00.000Z"));
    const scene: CanvasSceneJson = {
      elements: [{ id: "shape-1", type: "rectangle", x: 150, y: 170, width: 100, height: 80, customData: { khanect: { source: "ai_scene", evidenceRefs: [{ id: "seg-1" }] } } }],
      appState: { zoom: { value: 2 } },
      files: { file1: { id: "file1" } },
      khanect: { evidence: { "seg-1": { id: "seg-1" } }, reviewWidgets: { sectionWidgets: { decisions: "section-1" } } },
    };

    const next = buildNamedFrameScene(scene, "Beta Readiness", 120, 120);
    const frames = listCanvasFrames(next);

    expect(frames).toEqual([expect.objectContaining({ name: "Beta Readiness", order: 0, bounds: expect.objectContaining({ width: 960, height: 540 }) })]);
    expect(next.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "shape-1", customData: expect.objectContaining({ khanect: expect.objectContaining({ evidenceRefs: [{ id: "seg-1" }] }) }) }),
      expect.objectContaining({ type: "frame", customData: expect.objectContaining({ khanect: expect.objectContaining({ frame: expect.objectContaining({ name: "Beta Readiness" }) }) }) }),
      expect.objectContaining({ type: "text", text: "Beta Readiness" }),
    ]));
    expect(next.appState).toEqual(expect.objectContaining({ zoom: { value: 2 }, gridModeEnabled: true }));
    expect(next.files).toEqual(expect.objectContaining({ file1: { id: "file1" } }));
    expect(next.khanect).toEqual(expect.objectContaining({ evidence: expect.any(Object), reviewWidgets: expect.any(Object), exports: expect.objectContaining({ frames: expect.any(Array) }) }));
  });

  it("builds technical Markdown with diagram, decisions, actions, review, source, and evidence", () => {
    const markdown = buildTechnicalMarkdown({
      meeting: { id: "meeting-1", title: "Beta Readiness" },
      sourceType: "mermaid",
      sourceText: "flowchart TD\nA-->B",
      version: 7,
      scene: {
        elements: [
          { id: "decision", type: "text", text: "Decision: launch beta", customData: { khanect: { review: { stickyCategory: "decision", comments: [{ text: "Approved by team" }], votes: 2, priority: "high" }, evidenceRefs: [{ type: "decision", id: "dec-1", label: "Launch" }] } } },
          { id: "action", type: "text", text: "Action: notify users", customData: { khanect: { review: { stickyCategory: "action" }, evidenceRefs: [{ type: "action_item", id: "act-1", label: "Notify" }] } } },
        ],
        appState: {},
        files: { file1: { id: "file1" } },
        khanect: { mermaid: { source: "flowchart TD\nA-->B" } },
      },
    });

    expect(markdown.filename).toMatch(/khanect-canvas-technical-.*\.md/);
    expect(markdown.markdown).toContain("## Diagram summary");
    expect(markdown.markdown).toContain("Source sync warning");
    expect(markdown.markdown).toContain("```mermaid");
    expect(markdown.markdown).toContain("Decision: launch beta");
    expect(markdown.markdown).toContain("Action: notify users");
    expect(markdown.markdown).toContain("Approved by team");
    expect(markdown.markdown).toContain("decision:dec-1:Launch");
    expect(markdown.markdown).toContain("action_item:act-1:Notify");
    expect(markdown.markdown).toContain("Export helpers are read-only and preserve all existing scene metadata.");
  });

  it("builds honest slides-ready Markdown and refuses missing frames", () => {
    const empty = buildSlidesMarkdown({ elements: [], appState: {}, files: {} });
    expect(empty).toEqual({ ok: false, message: "Create at least one named frame before exporting slides." });

    const framed = buildNamedFrameScene({
      elements: [
        { id: "decision", type: "text", x: 200, y: 220, width: 200, height: 40, text: "Decision: launch beta", customData: { khanect: { evidenceRefs: [{ type: "decision", id: "dec-1", label: "Launch" }], review: { priority: "high", votes: 2 } } } },
      ],
      appState: {},
      files: {},
    }, "Launch slide", 120, 120);

    const result = buildSlidesMarkdown(framed, { id: "meeting-1", title: "Beta Readiness" });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.filename).toMatch(/khanect-canvas-slides-.*\.md/);
      expect(result.markdown).toContain("Format: slides-ready Markdown (PPTX binary unsupported).");
      expect(result.markdown).toContain("## Slide 1: Launch slide");
      expect(result.markdown).toContain("Decision: launch beta");
      expect(result.markdown).toContain("decision:dec-1:Launch");
      expect(result.markdown).toContain("priority:high");
    }
  });
});
