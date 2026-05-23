import type { CanvasSceneJson } from "../api";
import type { CanvasReaction } from "./canvasTypes";

export type CanvasReviewPriority = "low" | "medium" | "high" | "critical";
export type StickyCategory = "decision" | "risk" | "action" | "theme" | "open_question" | "parking_lot";
export type SectionWidgetType = "agenda" | "decisions" | "risks" | "action_items" | "open_questions" | "parking_lot";

export type CanvasReviewComment = {
  id: string;
  text: string;
  createdAt: string;
};

export type CanvasReviewAnnotation = CanvasReviewComment;

type ElementRecord = Record<string, unknown>;

export type CanvasReviewMetadata = {
  kind?: "sticky" | "section" | "object";
  comments?: CanvasReviewComment[];
  annotations?: CanvasReviewAnnotation[];
  reactions?: CanvasReaction[];
  votes?: number;
  priority?: CanvasReviewPriority;
  stickyCategory?: StickyCategory;
  sectionType?: SectionWidgetType;
  updatedAt?: string;
};

export const STICKY_CATEGORIES: StickyCategory[] = ["decision", "risk", "action", "theme", "open_question"];

export const SECTION_WIDGETS: { type: SectionWidgetType; label: string; color: string }[] = [
  { type: "agenda", label: "Agenda", color: "#e0f2fe" },
  { type: "decisions", label: "Decisions", color: "#dcfce7" },
  { type: "risks", label: "Risks", color: "#fee2e2" },
  { type: "action_items", label: "Action Items", color: "#fef3c7" },
  { type: "open_questions", label: "Open Questions", color: "#f5f3ff" },
  { type: "parking_lot", label: "Parking Lot", color: "#f8fafc" },
];

const PRIORITIES = new Set<CanvasReviewPriority>(["low", "medium", "high", "critical"]);
const SECTION_BY_TYPE = new Map(SECTION_WIDGETS.map((item) => [item.type, item]));

function isRecord(value: unknown): value is ElementRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeText(value: string): string {
  return value.trim().replace(/\s+/g, " ").slice(0, 240);
}

function khanectData(element: ElementRecord): ElementRecord {
  const customData = isRecord(element.customData) ? element.customData : {};
  return isRecord(customData.khanect) ? customData.khanect : {};
}

function reviewData(element: ElementRecord): CanvasReviewMetadata {
  const review = khanectData(element).review;
  return isRecord(review) ? review as CanvasReviewMetadata : {};
}

function withReview(element: ElementRecord, review: CanvasReviewMetadata): ElementRecord {
  const customData = isRecord(element.customData) ? element.customData : {};
  const khanect = isRecord(customData.khanect) ? customData.khanect : {};
  return {
    ...element,
    version: typeof element.version === "number" ? element.version + 1 : 1,
    customData: {
      ...customData,
      khanect: {
        ...khanect,
        source: typeof khanect.source === "string" ? khanect.source : "review_widget",
        review: { ...review, updatedAt: new Date(0).toISOString() },
      },
    },
  };
}

function baseElement(id: string, x: number, y: number, extra: ElementRecord): ElementRecord {
  return {
    id,
    x,
    y,
    angle: 0,
    strokeColor: "#1f2937",
    backgroundColor: "#fef9c3",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: { type: 3 },
    seed: 4100,
    version: 1,
    versionNonce: 4100,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    ...extra,
  };
}

function textElement(id: string, text: string, x: number, y: number, width: number, review: CanvasReviewMetadata, source = "review_widget"): ElementRecord {
  return baseElement(id, x, y, {
    type: "text",
    width,
    height: 60,
    text,
    originalText: text,
    fontSize: 16,
    fontFamily: 1,
    textAlign: "left",
    verticalAlign: "top",
    baseline: 18,
    containerId: null,
    backgroundColor: "transparent",
    strokeWidth: 1,
    customData: { khanect: { source, review } },
  });
}

function sceneParts(scene: CanvasSceneJson | null | undefined) {
  return {
    currentScene: scene ?? {},
    elements: Array.isArray(scene?.elements) ? scene.elements : [],
    files: isRecord(scene?.files) ? scene?.files : {},
    appState: isRecord(scene?.appState) ? scene?.appState : {},
    khanect: isRecord(scene?.khanect) ? scene?.khanect : {},
  };
}

export function addReviewCommentToScene(scene: CanvasSceneJson | null | undefined, selectedIds: string[], text: string): CanvasSceneJson {
  const cleanText = safeText(text);
  const targetIds = new Set(selectedIds);
  const { currentScene, elements, files, appState, khanect } = sceneParts(scene);
  const nextElements = elements.map((element) => {
    if (!isRecord(element) || typeof element.id !== "string" || !targetIds.has(element.id)) return element;
    const review = reviewData(element);
    const comments = Array.isArray(review.comments) ? review.comments : [];
    return withReview(element, { ...review, kind: review.kind ?? "object", comments: [...comments, { id: `comment-${Date.now()}`, text: cleanText, createdAt: new Date(0).toISOString() }] });
  });
  return { ...currentScene, type: "excalidraw", version: 2, elements: nextElements, appState, files, khanect };
}

export function addReviewAnnotationToScene(scene: CanvasSceneJson | null | undefined, selectedIds: string[], text: string): CanvasSceneJson {
  const cleanText = safeText(text);
  const targetIds = new Set(selectedIds);
  const { currentScene, elements, files, appState, khanect } = sceneParts(scene);
  const nextElements = elements.map((element) => {
    if (!isRecord(element) || typeof element.id !== "string" || !targetIds.has(element.id)) return element;
    const review = reviewData(element);
    const annotations = Array.isArray(review.annotations) ? review.annotations : [];
    return withReview(element, { ...review, kind: review.kind ?? "object", annotations: [...annotations, { id: `annotation-${Date.now()}`, text: cleanText, createdAt: new Date(0).toISOString() }] });
  });
  return { ...currentScene, type: "excalidraw", version: 2, elements: nextElements, appState, files, khanect };
}

export function setReviewVotePriority(scene: CanvasSceneJson | null | undefined, selectedIds: string[], voteDelta: number, priority?: CanvasReviewPriority): CanvasSceneJson {
  const targetIds = new Set(selectedIds);
  const { currentScene, elements, files, appState, khanect } = sceneParts(scene);
  const nextElements = elements.map((element) => {
    if (!isRecord(element) || typeof element.id !== "string" || !targetIds.has(element.id)) return element;
    const review = reviewData(element);
    const votes = Math.max(0, (typeof review.votes === "number" ? review.votes : 0) + voteDelta);
    return withReview(element, { ...review, kind: review.kind ?? "object", votes, priority: priority && PRIORITIES.has(priority) ? priority : review.priority });
  });
  return { ...currentScene, type: "excalidraw", version: 2, elements: nextElements, appState, files, khanect };
}

export function buildStickyNoteScene(text: string, scene: CanvasSceneJson | null | undefined, x = 160, y = 160): CanvasSceneJson {
  const cleanText = safeText(text) || "Sticky note";
  const { currentScene, elements, files, appState, khanect } = sceneParts(scene);
  const id = `khanect-sticky-${Date.now()}`;
  const review: CanvasReviewMetadata = { kind: "sticky", stickyCategory: "theme", votes: 0, priority: "medium", updatedAt: new Date(0).toISOString() };
  const shape = baseElement(id, x, y, {
    type: "rectangle",
    width: 190,
    height: 130,
    backgroundColor: "#fef9c3",
    customData: { khanect: { source: "review_widget", review } },
  });
  const label = textElement(`${id}-label`, cleanText, x + 14, y + 16, 162, review);
  return { ...currentScene, type: "excalidraw", version: 2, source: "https://khanect.local/canvas/review-widgets", elements: [...elements, shape, label], appState: { viewBackgroundColor: "#ffffff", gridModeEnabled: true, ...appState }, files, khanect };
}

export function buildSectionWidgetScene(type: SectionWidgetType, scene: CanvasSceneJson | null | undefined, x = 140, y = 140): CanvasSceneJson {
  const definition = SECTION_BY_TYPE.get(type);
  if (!definition) throw new Error(`Unknown section widget: ${type}`);
  const { currentScene, elements, files, appState, khanect } = sceneParts(scene);
  const id = `khanect-section-${type}-${Date.now()}`;
  const review: CanvasReviewMetadata = { kind: "section", sectionType: type, updatedAt: new Date(0).toISOString() };
  const shape = baseElement(id, x, y, {
    type: "rectangle",
    width: 260,
    height: 170,
    backgroundColor: definition.color,
    customData: { khanect: { source: "review_widget", review } },
  });
  const label = textElement(`${id}-label`, `${definition.label}\n\nAdd notes here`, x + 16, y + 16, 228, review);
  const reviewWidgets = isRecord(khanect.reviewWidgets) ? khanect.reviewWidgets : {};
  const sectionWidgets = isRecord(reviewWidgets.sectionWidgets) ? reviewWidgets.sectionWidgets : {};
  return {
    ...currentScene,
    type: "excalidraw",
    version: 2,
    source: "https://khanect.local/canvas/review-widgets",
    elements: [...elements, shape, label],
    appState: { viewBackgroundColor: "#ffffff", gridModeEnabled: true, ...appState },
    files,
    khanect: { ...khanect, reviewWidgets: { ...reviewWidgets, sectionWidgets: { ...sectionWidgets, [type]: id } } },
  };
}

function stickyText(element: ElementRecord, elements: unknown[]): string {
  const id = typeof element.id === "string" ? element.id : "";
  const label = elements.find((candidate): candidate is ElementRecord => isRecord(candidate) && candidate.id === `${id}-label` && typeof candidate.text === "string");
  return typeof label?.text === "string" ? label.text : typeof element.text === "string" ? element.text : "";
}

export function classifyStickyText(text: string): StickyCategory {
  const value = text.toLowerCase();
  if (/\b(decision|decided|approve|approved|choose|chosen|ship|go)\b/.test(value)) return "decision";
  if (/\b(risk|blocker|blocked|concern|issue|dependency|delay)\b/.test(value)) return "risk";
  if (/\b(action|todo|follow up|owner|next step|assign|due)\b/.test(value)) return "action";
  if (value.includes("?") || /\b(question|ask|unknown|clarify|need to know)\b/.test(value)) return "open_question";
  return "theme";
}

export function clusterStickyNotes(scene: CanvasSceneJson | null | undefined): { scene: CanvasSceneJson; counts: Record<StickyCategory, number>; changed: boolean } {
  const { currentScene, elements, files, appState, khanect } = sceneParts(scene);
  const counts = { decision: 0, risk: 0, action: 0, theme: 0, open_question: 0, parking_lot: 0 } satisfies Record<StickyCategory, number>;
  const groups: Record<StickyCategory, string[]> = { decision: [], risk: [], action: [], theme: [], open_question: [], parking_lot: [] };
  let changed = false;
  const nextElements = elements.map((element) => {
    if (!isRecord(element)) return element;
    const review = reviewData(element);
    if (review.kind !== "sticky") return element;
    const elementId = typeof element.id === "string" ? element.id : "";
    const isStickyLabel = element.type === "text" && elementId.endsWith("-label");
    const category = classifyStickyText(stickyText(element, elements));
    if (!isStickyLabel) {
      counts[category] += 1;
      if (elementId) groups[category].push(elementId);
    }
    changed ||= review.stickyCategory !== category;
    return withReview(element, { ...review, stickyCategory: category });
  });
  const reviewWidgets = isRecord(khanect.reviewWidgets) ? khanect.reviewWidgets : {};
  return {
    changed,
    counts,
    scene: {
      ...currentScene,
      type: "excalidraw",
      version: 2,
      elements: nextElements,
      appState,
      files,
      khanect: { ...khanect, reviewWidgets: { ...reviewWidgets, clustering: { updatedAt: new Date(0).toISOString(), groups } } },
    },
  };
}

export function reviewMetadataForElement(element: { customData?: Record<string, unknown> } | null | undefined): CanvasReviewMetadata {
  if (!element?.customData || !isRecord(element.customData.khanect)) return {};
  const review = element.customData.khanect.review;
  return isRecord(review) ? review as CanvasReviewMetadata : {};
}

export function addReactionToScene(scene: CanvasSceneJson | null | undefined, selectedIds: string[], emoji: string, userId: string, userName?: string): CanvasSceneJson {
  const targetIds = new Set(selectedIds);
  const { currentScene, elements, files, appState, khanect } = sceneParts(scene);
  const nextElements = elements.map((element) => {
    if (!isRecord(element) || typeof element.id !== "string" || !targetIds.has(element.id)) return element;
    const review = reviewData(element);
    const reactions: CanvasReaction[] = Array.isArray(review.reactions) ? review.reactions : [];
    // Prevent duplicate reaction from same user with same emoji
    if (reactions.some((r) => r.emoji === emoji && r.userId === userId)) return element;
    const newReaction: CanvasReaction = { emoji, userId, userName, createdAt: new Date().toISOString() };
    return withReview(element, { ...review, kind: review.kind ?? "object", reactions: [...reactions, newReaction] });
  });
  return { ...currentScene, type: "excalidraw", version: 2, elements: nextElements, appState, files, khanect };
}

export function removeReactionFromScene(scene: CanvasSceneJson | null | undefined, selectedIds: string[], emoji: string, userId: string): CanvasSceneJson {
  const targetIds = new Set(selectedIds);
  const { currentScene, elements, files, appState, khanect } = sceneParts(scene);
  const nextElements = elements.map((element) => {
    if (!isRecord(element) || typeof element.id !== "string" || !targetIds.has(element.id)) return element;
    const review = reviewData(element);
    const reactions: CanvasReaction[] = Array.isArray(review.reactions) ? review.reactions : [];
    const filtered = reactions.filter((r) => !(r.emoji === emoji && r.userId === userId));
    if (filtered.length === reactions.length) return element;
    return withReview(element, { ...review, reactions: filtered });
  });
  return { ...currentScene, type: "excalidraw", version: 2, elements: nextElements, appState, files, khanect };
}

export function reactionsForElements(elements: Array<{ customData?: Record<string, unknown> } | null | undefined>): CanvasReaction[] {
  return elements.flatMap((element) => {
    const meta = reviewMetadataForElement(element);
    return Array.isArray(meta.reactions) ? meta.reactions : [];
  });
}
