import { describe, expect, it } from "vitest";
import { convertMermaidToCanvasScene, mergeMermaidSceneIntoCanvas } from "./mermaidToCanvas";

describe("convertMermaidToCanvasScene", () => {
  it("renders supported flowchart nodes as editable canvas objects", () => {
    const result = convertMermaidToCanvasScene("flowchart TD\n  A[Start]\n  B(Review)\n  C{Ship?}");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.nodeCount).toBe(3);
    expect(result.scene.elements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "rectangle", customData: expect.objectContaining({ khanect: expect.objectContaining({ mermaidId: "A" }) }) }),
        expect.objectContaining({ type: "ellipse", customData: expect.objectContaining({ khanect: expect.objectContaining({ mermaidId: "B" }) }) }),
        expect.objectContaining({ type: "diamond", customData: expect.objectContaining({ khanect: expect.objectContaining({ mermaidId: "C" }) }) }),
        expect.objectContaining({ type: "text", text: "Start" }),
        expect.objectContaining({ type: "text", text: "Review" }),
        expect.objectContaining({ type: "text", text: "Ship?" }),
      ]),
    );
  });

  it("renders supported edges as lines/arrows with optional labels", () => {
    const result = convertMermaidToCanvasScene("flowchart LR\n  A[Start] -->|yes| B[Done]\n  B --- C[Archive]");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.edgeCount).toBe(2);
    expect(result.scene.elements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "arrow", endArrowhead: "arrow", customData: expect.objectContaining({ khanect: expect.objectContaining({ from: "A", to: "B" }) }) }),
        expect.objectContaining({ type: "line", endArrowhead: null, customData: expect.objectContaining({ khanect: expect.objectContaining({ from: "B", to: "C" }) }) }),
        expect.objectContaining({ type: "text", text: "yes" }),
      ]),
    );
  });

  it("merges generated Mermaid elements with existing manual scene data", () => {
    const result = convertMermaidToCanvasScene("flowchart TD\n  A --> B");

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const merged = mergeMermaidSceneIntoCanvas(
      {
        elements: [
          { id: "manual-note", type: "text", text: "Manual note" },
          { id: "old-mermaid", type: "rectangle", customData: { khanect: { source: "mermaid" } } },
        ],
        appState: { zoom: { value: 2 } },
        files: { manual: { id: "manual" } },
      },
      result.scene,
    );

    expect(merged.elements).toEqual(expect.arrayContaining([expect.objectContaining({ id: "manual-note" })]));
    expect(merged.elements).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: "old-mermaid" })]));
    expect(merged.files).toEqual(expect.objectContaining({ manual: { id: "manual" } }));
    expect(merged.appState).toEqual(expect.objectContaining({ zoom: { value: 2 } }));
  });

  it("fails unsupported syntax honestly without a scene", () => {
    const result = convertMermaidToCanvasScene("sequenceDiagram\n  Alice->>Bob: Hi");

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/Only Mermaid flowchart\/graph/);
  });

  it("reports unsupported flowchart lines without blocking supported conversion", () => {
    const result = convertMermaidToCanvasScene("flowchart TD\n  A --> B\n  classDef warn fill:#f00");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.warnings).toEqual(["Unsupported Mermaid syntax skipped: classDef warn fill:#f00"]);
    expect(result.scene.khanect).toEqual(expect.objectContaining({ mermaid: expect.objectContaining({ warnings: result.warnings }) }));
  });
});
