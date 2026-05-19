import { describe, expect, it } from "vitest";
import { convertMermaidToCanvasScene } from "./mermaidToCanvas";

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
