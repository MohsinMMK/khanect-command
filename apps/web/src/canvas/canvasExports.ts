import type { CanvasSceneJson } from "../api";
import type { CanvasMeetingContext } from "./canvasTypes";

export type CanvasFrameMetadata = {
  id: string;
  name: string;
  order: number;
  kind: "presentation_frame";
  createdAt: string;
  bounds: { x: number; y: number; width: number; height: number };
};

type ElementRecord = Record<string, unknown>;

const FRAME_WIDTH = 960;
const FRAME_HEIGHT = 540;

function isRecord(value: unknown): value is ElementRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeName(value: string): string {
  return value.trim().replace(/\s+/g, " ").slice(0, 80) || "Canvas frame";
}

function safeText(value: string): string {
  return value.trim().replace(/\s+/g, " ").slice(0, 240);
}

function sceneParts(scene: CanvasSceneJson | null | undefined) {
  return {
    currentScene: scene ?? {},
    elements: Array.isArray(scene?.elements) ? scene.elements : [],
    files: isRecord(scene?.files) ? scene.files : {},
    appState: isRecord(scene?.appState) ? scene.appState : {},
    khanect: isRecord(scene?.khanect) ? scene.khanect : {},
  };
}

function elementBounds(element: ElementRecord) {
  const x = typeof element.x === "number" ? element.x : 0;
  const y = typeof element.y === "number" ? element.y : 0;
  const width = typeof element.width === "number" ? element.width : 0;
  const height = typeof element.height === "number" ? element.height : 0;
  return { x, y, width, height };
}

function baseElement(id: string, x: number, y: number, extra: ElementRecord): ElementRecord {
  return {
    id,
    x,
    y,
    angle: 0,
    strokeColor: "#2563eb",
    backgroundColor: "transparent",
    fillStyle: "hachure",
    strokeWidth: 2,
    strokeStyle: "dashed",
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: { type: 3 },
    seed: 3300,
    version: 1,
    versionNonce: 3300,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    ...extra,
  };
}

function labelElement(id: string, name: string, x: number, y: number, frameId: string): ElementRecord {
  return baseElement(id, x + 20, y + 18, {
    type: "text",
    width: 360,
    height: 36,
    text: name,
    originalText: name,
    fontSize: 24,
    fontFamily: 1,
    textAlign: "left",
    verticalAlign: "top",
    baseline: 28,
    containerId: null,
    backgroundColor: "transparent",
    strokeWidth: 1,
    customData: { khanect: { source: "export_frame", frameId } },
  });
}

function frameMetadata(element: ElementRecord, fallbackOrder: number): CanvasFrameMetadata | null {
  const customData = isRecord(element.customData) ? element.customData : {};
  const khanect = isRecord(customData.khanect) ? customData.khanect : {};
  const frame = isRecord(khanect.frame) ? khanect.frame : null;
  if (!frame) return null;
  const id = typeof frame.id === "string" ? frame.id : typeof element.id === "string" ? element.id : `frame-${fallbackOrder}`;
  const name = typeof frame.name === "string" ? safeName(frame.name) : `Frame ${fallbackOrder + 1}`;
  const bounds = elementBounds(element);
  return {
    id,
    name,
    order: typeof frame.order === "number" ? frame.order : fallbackOrder,
    kind: "presentation_frame",
    createdAt: typeof frame.createdAt === "string" ? frame.createdAt : new Date(0).toISOString(),
    bounds,
  };
}

export function listCanvasFrames(scene: CanvasSceneJson | null | undefined): CanvasFrameMetadata[] {
  const elements = Array.isArray(scene?.elements) ? scene.elements : [];
  return elements
    .filter(isRecord)
    .map((element, index) => frameMetadata(element, index))
    .filter((frame): frame is CanvasFrameMetadata => Boolean(frame))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function buildNamedFrameScene(scene: CanvasSceneJson | null | undefined, name: string, x = 120, y = 120): CanvasSceneJson {
  const cleanName = safeName(name);
  const { currentScene, elements, files, appState, khanect } = sceneParts(scene);
  const frames = listCanvasFrames(scene);
  const order = frames.length;
  const id = `khanect-frame-${Date.now()}-${order}-${Math.random().toString(36).slice(2, 8)}`;
  const bounds = { x, y, width: FRAME_WIDTH, height: FRAME_HEIGHT };
  const metadata: CanvasFrameMetadata = { id, name: cleanName, order, kind: "presentation_frame", createdAt: new Date().toISOString(), bounds };
  const frameElement = baseElement(id, x, y, {
    type: "frame",
    name: cleanName,
    width: FRAME_WIDTH,
    height: FRAME_HEIGHT,
    customData: { khanect: { source: "export_frame", frame: metadata } },
  });
  const exports = isRecord(khanect.exports) ? khanect.exports : {};
  return {
    ...currentScene,
    type: "excalidraw",
    version: 2,
    source: "https://khanect.local/canvas/exports",
    elements: [...elements, frameElement, labelElement(`${id}-label`, cleanName, x, y, id)],
    appState: { viewBackgroundColor: "#ffffff", gridModeEnabled: true, ...appState },
    files,
    khanect: { ...khanect, exports: { ...exports, frames: [...frames, metadata] } },
  };
}

function elementInsideFrame(element: ElementRecord, frame: CanvasFrameMetadata): boolean {
  const bounds = elementBounds(element);
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  return centerX >= frame.bounds.x && centerX <= frame.bounds.x + frame.bounds.width && centerY >= frame.bounds.y && centerY <= frame.bounds.y + frame.bounds.height;
}

function khanectData(element: ElementRecord): ElementRecord {
  const customData = isRecord(element.customData) ? element.customData : {};
  return isRecord(customData.khanect) ? customData.khanect : {};
}

function evidenceSummary(element: ElementRecord): string[] {
  const refs = khanectData(element).evidenceRefs;
  if (!Array.isArray(refs)) return [];
  return refs.filter(isRecord).map((ref) => [ref.type, ref.id, ref.label].filter((value) => typeof value === "string" && value).join(":"));
}

function reviewSummary(element: ElementRecord): string[] {
  const review = khanectData(element).review;
  if (!isRecord(review)) return [];
  const parts: string[] = [];
  if (typeof review.stickyCategory === "string") parts.push(`sticky:${review.stickyCategory}`);
  if (typeof review.sectionType === "string") parts.push(`section:${review.sectionType}`);
  if (typeof review.priority === "string") parts.push(`priority:${review.priority}`);
  if (typeof review.votes === "number") parts.push(`votes:${review.votes}`);
  return parts;
}

export function buildSlidesMarkdown(scene: CanvasSceneJson | null | undefined, meeting?: CanvasMeetingContext): { ok: true; filename: string; markdown: string; frameCount: number } | { ok: false; message: string } {
  const frames = listCanvasFrames(scene);
  if (!frames.length) return { ok: false, message: "Create at least one named frame before exporting slides." };
  const elements = (Array.isArray(scene?.elements) ? scene.elements : []).filter(isRecord);
  const lines: string[] = [
    "# Khanect Canvas Slides",
    "",
    `Meeting: ${meeting?.title ?? "Standalone canvas"}`,
    meeting?.id ? `Meeting ID: ${meeting.id}` : "Meeting ID: n/a",
    "Format: slides-ready Markdown. PPTX binary generation is not available in this local build.",
    "",
  ];

  for (const frame of frames) {
    const members = elements.filter((element) => element.id !== frame.id && element.id !== `${frame.id}-label` && elementInsideFrame(element, frame));
    const textSnippets = members.map((element) => typeof element.text === "string" ? safeText(element.text) : "").filter(Boolean).slice(0, 8);
    const evidence = members.flatMap(evidenceSummary).filter(Boolean).slice(0, 8);
    const review = members.flatMap(reviewSummary).filter(Boolean).slice(0, 8);
    lines.push(
      `## Slide ${frame.order + 1}: ${frame.name}`,
      "",
      `- Bounds: x=${frame.bounds.x}, y=${frame.bounds.y}, width=${frame.bounds.width}, height=${frame.bounds.height}`,
      `- Elements in frame: ${members.length}`,
      `- Text: ${textSnippets.length ? textSnippets.join("; ") : "No text snippets found."}`,
      `- Evidence refs: ${evidence.length ? evidence.join("; ") : "None"}`,
      `- Review metadata: ${review.length ? review.join("; ") : "None"}`,
      "",
    );
  }

  return {
    ok: true,
    filename: `khanect-canvas-slides-${new Date().toISOString().slice(0, 10)}.md`,
    markdown: lines.join("\n"),
    frameCount: frames.length,
  };
}

function countByType(elements: ElementRecord[]): Record<string, number> {
  return elements.reduce<Record<string, number>>((counts, element) => {
    const type = typeof element.type === "string" ? element.type : "unknown";
    counts[type] = (counts[type] ?? 0) + 1;
    return counts;
  }, {});
}

function sourceText(scene: CanvasSceneJson | null | undefined): string {
  const khanect = isRecord(scene?.khanect) ? scene.khanect : {};
  const mermaid = isRecord(khanect.mermaid) ? khanect.mermaid : {};
  return typeof mermaid.source === "string" ? mermaid.source.trim() : "";
}

function reviewData(element: ElementRecord): ElementRecord {
  const review = khanectData(element).review;
  return isRecord(review) ? review : {};
}

function elementText(element: ElementRecord): string {
  return typeof element.text === "string" ? safeText(element.text) : "";
}

function reviewTextLines(elements: ElementRecord[], category: string): string[] {
  return elements
    .filter((element) => reviewData(element).stickyCategory === category || reviewData(element).sectionType === category)
    .map(elementText)
    .filter(Boolean);
}

export function buildTechnicalMarkdown(args: { scene: CanvasSceneJson | null | undefined; meeting?: CanvasMeetingContext; sourceType?: string; sourceText?: string; version?: number }): { filename: string; markdown: string } {
  const elements = (Array.isArray(args.scene?.elements) ? args.scene.elements : []).filter(isRecord);
  const frames = listCanvasFrames(args.scene);
  const counts = countByType(elements);
  const files = isRecord(args.scene?.files) ? Object.keys(args.scene.files).length : 0;
  const source = (args.sourceText?.trim() || sourceText(args.scene));
  const evidenceLines = elements.flatMap((element) => evidenceSummary(element).map((summary) => `- ${summary}`));
  const reviewLines = elements.flatMap((element) => {
    const review = reviewData(element);
    const lines: string[] = [];
    const text = elementText(element);
    if (Array.isArray(review.comments)) lines.push(...review.comments.filter(isRecord).map((comment) => `- Comment${text ? ` on “${text}”` : ""}: ${safeText(String(comment.text ?? ""))}`));
    if (Array.isArray(review.annotations)) lines.push(...review.annotations.filter(isRecord).map((annotation) => `- Annotation${text ? ` on “${text}”` : ""}: ${safeText(String(annotation.text ?? ""))}`));
    if (typeof review.votes === "number" || typeof review.priority === "string") lines.push(`- Review signal${text ? ` on “${text}”` : ""}: votes=${review.votes ?? 0}, priority=${review.priority ?? "unset"}`);
    return lines;
  });
  const decisionLines = [...reviewTextLines(elements, "decision"), ...evidenceLines.filter((line) => line.includes("decision"))];
  const actionLines = [...reviewTextLines(elements, "action"), ...reviewTextLines(elements, "action_items"), ...evidenceLines.filter((line) => line.includes("action_item"))];
  const sourceWarning = source ? "Source sync warning: Mermaid/source text may be stale after manual canvas edits; reverse sync from arbitrary canvas edits is unsupported." : "No Mermaid/source text is attached.";
  const lines = [
    "# Khanect Canvas Technical Export",
    "",
    `Meeting: ${args.meeting?.title ?? "Standalone canvas"}`,
    args.meeting?.id ? `Meeting ID: ${args.meeting.id}` : "Meeting ID: n/a",
    args.version ? `Scene version: ${args.version}` : "Scene version: n/a",
    "",
    "## Diagram summary",
    "",
    `- Elements: ${elements.length}`,
    `- Element types: ${Object.entries(counts).map(([type, count]) => `${type}=${count}`).join(", ") || "none"}`,
    `- Named frames: ${frames.map((frame) => frame.name).join(", ") || "none"}`,
    `- Files: ${files}`,
    `- Source type: ${args.sourceType ?? "unknown"}`,
    "",
    "## Mermaid/source",
    "",
    sourceWarning,
    source ? "" : undefined,
    source ? "```mermaid" : undefined,
    source || undefined,
    source ? "```" : undefined,
    "",
    "## Decisions",
    "",
    ...(decisionLines.length ? decisionLines.map((line) => line.startsWith("-") ? line : `- ${line}`) : ["- No decision metadata found."]),
    "",
    "## Action items",
    "",
    ...(actionLines.length ? actionLines.map((line) => line.startsWith("-") ? line : `- ${line}`) : ["- No action item metadata found."]),
    "",
    "## Review widgets",
    "",
    ...(reviewLines.length ? reviewLines : ["- No comments, annotations, votes, or priorities found."]),
    "",
    "## Sources and evidence",
    "",
    ...(evidenceLines.length ? evidenceLines : ["- No evidence refs found."]),
    "",
    "## Export integrity",
    "",
    "- Export is local/read-only and does not mutate scene JSON.",
    "- Existing evidence, review, layout, template, library, image, Mermaid, appState, and files metadata are preserved by export helpers.",
  ].filter((line): line is string => typeof line === "string");

  return {
    filename: `khanect-canvas-technical-${new Date().toISOString().slice(0, 10)}.md`,
    markdown: lines.join("\n"),
  };
}

export function triggerTextDownload(text: string, filename: string, type = "text/markdown") {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
