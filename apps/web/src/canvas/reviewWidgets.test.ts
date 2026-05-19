import { describe, expect, it, vi } from "vitest";
import { addReviewAnnotationToScene, addReviewCommentToScene, buildSectionWidgetScene, buildStickyNoteScene, classifyStickyText, clusterStickyNotes, SECTION_WIDGETS, setReviewVotePriority } from "./reviewWidgets";
import type { CanvasSceneJson } from "../api";

describe("reviewWidgets", () => {
  it("adds comments and annotations without replacing existing khanect metadata", () => {
    vi.spyOn(Date, "now").mockReturnValue(42);
    const scene: CanvasSceneJson = {
      elements: [{ id: "shape-1", type: "rectangle", customData: { khanect: { source: "ai_scene", evidenceRefs: [{ id: "seg-1" }] } } }],
      appState: {},
      files: {},
      khanect: { evidence: { "seg-1": {} } },
    };

    const withComment = addReviewCommentToScene(scene, ["shape-1"], " Looks good ");
    const withAnnotation = addReviewAnnotationToScene(withComment, ["shape-1"], " Needs context ");
    const elements = withAnnotation.elements as Record<string, unknown>[];
    const element = elements[0];
    const khanect = (element.customData as Record<string, Record<string, unknown>>).khanect;
    const review = khanect.review as Record<string, unknown>;

    expect(khanect.source).toBe("ai_scene");
    expect(khanect.evidenceRefs).toEqual([{ id: "seg-1" }]);
    expect(review.comments).toEqual([expect.objectContaining({ id: "comment-42", text: "Looks good" })]);
    expect(review.annotations).toEqual([expect.objectContaining({ id: "annotation-42", text: "Needs context" })]);
    expect(withAnnotation.khanect).toEqual({ evidence: { "seg-1": {} } });
  });

  it("adds sticky notes with persistent review metadata", () => {
    vi.spyOn(Date, "now").mockReturnValue(100);
    const scene = buildStickyNoteScene("Decision: ship beta", { elements: [{ id: "manual" }], appState: {}, files: {}, khanect: { existing: true } }, 10, 20);

    expect(scene.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "khanect-sticky-100", type: "rectangle", customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "review_widget", review: expect.objectContaining({ kind: "sticky", stickyCategory: "theme" }) }) }) }),
      expect.objectContaining({ id: "khanect-sticky-100-label", type: "text", text: "Decision: ship beta" }),
    ]));
    expect(scene.khanect).toEqual({ existing: true });
  });

  it("creates required persistent section widgets", () => {
    expect(SECTION_WIDGETS.map((section) => section.label)).toEqual(["Agenda", "Decisions", "Risks", "Action Items", "Open Questions", "Parking Lot"]);
    vi.spyOn(Date, "now").mockReturnValue(200);

    const scene = buildSectionWidgetScene("decisions", { elements: [], appState: {}, files: {}, khanect: { existing: true } }, 30, 40);

    expect(scene.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "khanect-section-decisions-200", type: "rectangle", customData: expect.objectContaining({ khanect: expect.objectContaining({ review: expect.objectContaining({ kind: "section", sectionType: "decisions" }) }) }) }),
      expect.objectContaining({ id: "khanect-section-decisions-200-label", type: "text", text: "Decisions\n\nAdd notes here" }),
    ]));
    expect(scene.khanect).toEqual(expect.objectContaining({
      existing: true,
      reviewWidgets: expect.objectContaining({ sectionWidgets: expect.objectContaining({ decisions: "khanect-section-decisions-200" }) }),
    }));
  });

  it("clusters sticky notes into scene-level groups", () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(1).mockReturnValueOnce(2);
    const withDecision = buildStickyNoteScene("Decision: approve launch", { elements: [], appState: {}, files: {} }, 0, 0);
    const withRisk = buildStickyNoteScene("Risk: dependency delay", withDecision, 220, 0);

    const result = clusterStickyNotes(withRisk);
    const elements = result.scene.elements as Record<string, unknown>[];

    expect(result.counts).toEqual(expect.objectContaining({ decision: 1, risk: 1, action: 0, theme: 0, open_question: 0 }));
    expect(elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "khanect-sticky-1", customData: expect.objectContaining({ khanect: expect.objectContaining({ review: expect.objectContaining({ stickyCategory: "decision" }) }) }) }),
      expect.objectContaining({ id: "khanect-sticky-2", customData: expect.objectContaining({ khanect: expect.objectContaining({ review: expect.objectContaining({ stickyCategory: "risk" }) }) }) }),
    ]));
    expect(result.scene.khanect).toEqual(expect.objectContaining({ reviewWidgets: expect.objectContaining({ clustering: expect.objectContaining({ groups: expect.objectContaining({ decision: ["khanect-sticky-1"], risk: ["khanect-sticky-2"] }) }) }) }));
  });

  it("updates votes and priority for selected objects", () => {
    const scene = setReviewVotePriority({ elements: [{ id: "sticky", customData: { khanect: { review: { kind: "sticky", votes: 2 } } } }], appState: {}, files: {} }, ["sticky"], 1, "high");
    const elements = scene.elements as Record<string, unknown>[];
    const element = elements[0];
    const review = ((element.customData as Record<string, Record<string, unknown>>).khanect.review as Record<string, unknown>);

    expect(review.votes).toBe(3);
    expect(review.priority).toBe("high");
  });

  it("classifies sticky text deterministically", () => {
    expect(classifyStickyText("Decision: approve launch")).toBe("decision");
    expect(classifyStickyText("Risk: dependency delay")).toBe("risk");
    expect(classifyStickyText("Action owner due Friday")).toBe("action");
    expect(classifyStickyText("Can we clarify pricing?")).toBe("open_question");
    expect(classifyStickyText("Customer onboarding notes")).toBe("theme");
  });
});
