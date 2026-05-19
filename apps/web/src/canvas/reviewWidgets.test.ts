import { describe, expect, it, vi } from "vitest";
import { addReviewAnnotationToScene, addReviewCommentToScene, buildStickyNoteScene, classifyStickyText, setReviewVotePriority } from "./reviewWidgets";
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
