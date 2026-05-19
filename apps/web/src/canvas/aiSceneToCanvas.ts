import type { CanvasSceneJson } from "../api";
import { createLibraryElements, findCanvasLibraryItem } from "./libraryCatalog";

export type AiSceneElementKind = "rectangle" | "ellipse" | "diamond" | "text" | "line" | "arrow" | "library_icon";

export type AiSceneInputElement = {
  id?: string;
  type: AiSceneElementKind;
  x: number;
  y: number;
  width?: number;
  height?: number;
  text?: string;
  label?: string;
  semanticName?: string;
  strokeColor?: string;
  backgroundColor?: string;
};

export type AiSceneInput = {
  title?: string;
  metadata?: Record<string, unknown>;
  elements: AiSceneInputElement[];
};

export type AiSceneConversionResult =
  | { ok: true; scene: CanvasSceneJson; elementCount: number; title: string; warnings: string[] }
  | { ok: false; error: string; warnings: string[] };

type ElementRecord = Record<string, unknown>;

const MAX_ELEMENTS = 50;
const MAX_TEXT_LENGTH = 280;
const MIN_SIZE = 8;
const MAX_SIZE = 1200;
const DEFAULT_WIDTH = 180;
const DEFAULT_HEIGHT = 72;
const DEFAULT_TEXT_WIDTH = 220;
const DEFAULT_TEXT_HEIGHT = 48;
const DEFAULT_LINE_WIDTH = 180;
const DEFAULT_LINE_HEIGHT = 0;
const COLOR_PATTERN = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i;
const allowedKinds = new Set<AiSceneElementKind>(["rectangle", "ellipse", "diamond", "text", "line", "arrow", "library_icon"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${field} must be a finite number.`);
  return value;
}

function optionalText(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw new Error(`${field} must be text.`);
  const text = value.trim();
  if (text.length > MAX_TEXT_LENGTH) throw new Error(`${field} must be ${MAX_TEXT_LENGTH} characters or less.`);
  return text;
}

function optionalColor(value: unknown, field: string, fallback: string): string {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "string" || !COLOR_PATTERN.test(value)) throw new Error(`${field} must be a hex color like #1f2937.`);
  return value;
}

function boundedSize(value: unknown, field: string, fallback: number): number {
  if (value === undefined || value === null) return fallback;
  const numberValue = finiteNumber(value, field);
  if (numberValue < MIN_SIZE || numberValue > MAX_SIZE) throw new Error(`${field} must be between ${MIN_SIZE} and ${MAX_SIZE}.`);
  return numberValue;
}

function boundedVector(value: unknown, field: string, fallback: number): number {
  if (value === undefined || value === null) return fallback;
  const numberValue = finiteNumber(value, field);
  if (Math.abs(numberValue) > MAX_SIZE) throw new Error(`${field} must be between -${MAX_SIZE} and ${MAX_SIZE}.`);
  return numberValue;
}

function normalizeId(rawId: unknown, index: number): string {
  const text = optionalText(rawId, `elements[${index}].id`);
  const slug = text?.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return slug || `element-${index + 1}`;
}

function validateElement(value: unknown, index: number): AiSceneInputElement {
  if (!isRecord(value)) throw new Error(`elements[${index}] must be an object.`);
  if (typeof value.type !== "string" || !allowedKinds.has(value.type as AiSceneElementKind)) {
    throw new Error(`elements[${index}].type must be one of rectangle, ellipse, diamond, text, line, arrow, or library_icon.`);
  }

  const type = value.type as AiSceneElementKind;
  const fallbackWidth = type === "text" ? DEFAULT_TEXT_WIDTH : type === "line" || type === "arrow" ? DEFAULT_LINE_WIDTH : DEFAULT_WIDTH;
  const fallbackHeight = type === "text" ? DEFAULT_TEXT_HEIGHT : type === "line" || type === "arrow" ? DEFAULT_LINE_HEIGHT : DEFAULT_HEIGHT;

  return {
    id: normalizeId(value.id, index),
    type,
    x: finiteNumber(value.x, `elements[${index}].x`),
    y: finiteNumber(value.y, `elements[${index}].y`),
    width: type === "line" || type === "arrow" ? boundedVector(value.width, `elements[${index}].width`, fallbackWidth) : boundedSize(value.width, `elements[${index}].width`, fallbackWidth),
    height: type === "line" || type === "arrow" ? boundedVector(value.height, `elements[${index}].height`, fallbackHeight) : boundedSize(value.height, `elements[${index}].height`, fallbackHeight),
    text: optionalText(value.text, `elements[${index}].text`),
    label: optionalText(value.label, `elements[${index}].label`),
    semanticName: type === "library_icon" ? (optionalText(value.semanticName, `elements[${index}].semanticName`) ?? optionalText(value.name, `elements[${index}].name`) ?? optionalText(value.icon, `elements[${index}].icon`) ?? "unknown") : undefined,
    strokeColor: optionalColor(value.strokeColor, `elements[${index}].strokeColor`, "#1f2937"),
    backgroundColor: optionalColor(value.backgroundColor, `elements[${index}].backgroundColor`, type === "text" || type === "line" || type === "arrow" ? "transparent" : "#f8fafc"),
  };
}

export function validateAiSceneInput(value: unknown): AiSceneInput {
  if (!isRecord(value)) throw new Error("AI scene must be a JSON object.");
  if (!Array.isArray(value.elements)) throw new Error("AI scene must include an elements array.");
  if (value.elements.length === 0) throw new Error("AI scene must include at least one element.");
  if (value.elements.length > MAX_ELEMENTS) throw new Error(`AI scene supports at most ${MAX_ELEMENTS} elements.`);

  const title = optionalText(value.title, "title") ?? "Untitled AI scene";
  const metadata = isRecord(value.metadata) ? value.metadata : {};
  const seenIds = new Set<string>();
  const elements = value.elements.map((element, index) => {
    const validated = validateElement(element, index);
    if (validated.id && seenIds.has(validated.id)) throw new Error(`elements[${index}].id duplicates another AI scene element id: ${validated.id}.`);
    if (validated.id) seenIds.add(validated.id);
    return validated;
  });
  return { title, metadata, elements };
}

function baseElement(id: string, element: AiSceneInputElement, extra: ElementRecord = {}): ElementRecord {
  return {
    id,
    x: element.x,
    y: element.y,
    angle: 0,
    strokeColor: element.strokeColor,
    backgroundColor: element.backgroundColor,
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: null,
    seed: 2000,
    version: 1,
    versionNonce: 2000,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    customData: { khanect: { source: "ai_scene", aiSceneId: element.id } },
    ...extra,
  };
}

function textElement(id: string, element: AiSceneInputElement, text: string, x = element.x, y = element.y): ElementRecord {
  return baseElement(id, { ...element, x, y, backgroundColor: "transparent" }, {
    type: "text",
    width: element.width ?? DEFAULT_TEXT_WIDTH,
    height: element.height ?? DEFAULT_TEXT_HEIGHT,
    text,
    originalText: text,
    fontSize: 18,
    fontFamily: 1,
    textAlign: "center",
    verticalAlign: "middle",
    baseline: 23,
    containerId: null,
    strokeWidth: 1,
  });
}

function convertElement(element: AiSceneInputElement, index: number, warnings: string[]): ElementRecord[] {
  const id = `khanect-ai-${element.id || index + 1}`;
  if (element.type === "library_icon") {
    const item = findCanvasLibraryItem(element.semanticName ?? "");
    if (!item) {
      warnings.push(`Missing library icon “${element.semanticName ?? "unknown"}” fell back to labeled safe shape.`);
      return [
        baseElement(`${id}-fallback`, { ...element, backgroundColor: "#fef3c7" }, { type: "rectangle", width: element.width ?? DEFAULT_WIDTH, height: element.height ?? DEFAULT_HEIGHT, roundness: { type: 3 }, customData: { khanect: { source: "ai_scene", aiSceneId: element.id, missingLibraryIcon: element.semanticName ?? "unknown" } } }),
        textElement(`${id}-fallback-label`, { ...element, width: 140, height: 32 }, element.label || `Missing: ${element.semanticName ?? "icon"}`, element.x + 20, element.y + 20),
      ];
    }
    return createLibraryElements(item, element.x, element.y, id).map((libraryElement) => ({
      ...libraryElement,
      customData: { khanect: { source: "ai_scene", aiSceneId: element.id, libraryItemId: item.id, semanticName: item.semanticName, libraryKind: item.kind } },
    }));
  }
  if (element.type === "text") return [textElement(id, element, element.text || element.label || "Text")];
  if (element.type === "line" || element.type === "arrow") {
    const line = baseElement(id, element, {
      type: element.type,
      width: element.width,
      height: element.height,
      points: [[0, 0], [element.width ?? DEFAULT_LINE_WIDTH, element.height ?? DEFAULT_LINE_HEIGHT]],
      startBinding: null,
      endBinding: null,
      startArrowhead: null,
      endArrowhead: element.type === "arrow" ? "arrow" : null,
    });
    return element.label ? [line, textElement(`${id}-label`, { ...element, width: 120, height: 28 }, element.label, element.x + (element.width ?? 0) / 2 - 60, element.y + (element.height ?? 0) / 2 - 14)] : [line];
  }

  const shape = baseElement(id, element, {
    type: element.type,
    width: element.width,
    height: element.height,
    roundness: element.type === "rectangle" ? { type: 3 } : null,
  });
  const label = element.text || element.label;
  return label ? [shape, textElement(`${id}-label`, { ...element, width: Math.max(40, (element.width ?? DEFAULT_WIDTH) - 24), height: 32 }, label, element.x + 12, element.y + Math.max(8, ((element.height ?? DEFAULT_HEIGHT) - 32) / 2))] : [shape];
}

function buildScene(input: AiSceneInput): { scene: CanvasSceneJson; warnings: string[] } {
  const warnings: string[] = [];
  const elements = input.elements.flatMap((element, index) => convertElement(element, index, warnings));
  return { scene: {
    type: "excalidraw",
    version: 2,
    source: "https://khanect.local/canvas/ai-scene",
    elements,
    appState: { viewBackgroundColor: "#ffffff", gridModeEnabled: true },
    files: {},
    khanect: {
      aiScene: {
        title: input.title,
        elementCount: input.elements.length,
        metadata: input.metadata,
      },
    },
  }, warnings };
}

export function convertAiSceneToCanvasScene(input: unknown): AiSceneConversionResult {
  try {
    const validated = validateAiSceneInput(input);
    const built = buildScene(validated);
    return { ok: true, scene: built.scene, elementCount: validated.elements.length, title: validated.title ?? "Untitled AI scene", warnings: built.warnings };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "AI scene conversion failed.", warnings: [] };
  }
}

export function isAiSceneGeneratedElement(element: unknown): boolean {
  if (!isRecord(element)) return false;
  const customData = element.customData;
  if (!isRecord(customData)) return false;
  const khanect = customData.khanect;
  return isRecord(khanect) && khanect.source === "ai_scene";
}

export function mergeAiSceneIntoCanvas(currentScene: CanvasSceneJson | null | undefined, aiScene: CanvasSceneJson): CanvasSceneJson {
  const currentElements = Array.isArray(currentScene?.elements) ? currentScene.elements : [];
  const aiElements = Array.isArray(aiScene.elements) ? aiScene.elements : [];
  const nonAiElements = currentElements.filter((element) => !isAiSceneGeneratedElement(element));
  const currentFiles = isRecord(currentScene?.files) ? currentScene.files : {};
  const aiFiles = isRecord(aiScene.files) ? aiScene.files : {};
  const currentAppState = isRecord(currentScene?.appState) ? currentScene.appState : {};
  const aiAppState = isRecord(aiScene.appState) ? aiScene.appState : {};
  const currentKhanect = isRecord(currentScene?.khanect) ? currentScene.khanect : {};
  const aiKhanect = isRecord(aiScene.khanect) ? aiScene.khanect : {};

  return {
    ...(currentScene ?? {}),
    ...aiScene,
    elements: [...nonAiElements, ...aiElements],
    appState: { ...aiAppState, ...currentAppState },
    files: { ...aiFiles, ...currentFiles },
    khanect: { ...currentKhanect, ...aiKhanect },
  };
}
