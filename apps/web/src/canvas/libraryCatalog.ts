import type { CanvasSceneJson } from "../api";

export type CanvasLibraryKind = "icon" | "shape";

export type CanvasLibraryItem = {
  id: string;
  semanticName: string;
  label: string;
  kind: CanvasLibraryKind;
  description: string;
  tags: string[];
  iconName: string;
};

type ElementRecord = Record<string, unknown>;

export const CANVAS_LIBRARY_ITEMS: CanvasLibraryItem[] = [
  { id: "users", semanticName: "users", label: "Users", kind: "icon", description: "People or participants", tags: ["people", "team", "actors"], iconName: "UserGroupIcon" },
  { id: "client", semanticName: "client", label: "Client", kind: "icon", description: "Browser, app, or external client", tags: ["browser", "app", "frontend"], iconName: "MonitorDotIcon" },
  { id: "api", semanticName: "api", label: "API", kind: "icon", description: "HTTP or service API", tags: ["endpoint", "service", "backend"], iconName: "ServerStack01Icon" },
  { id: "database", semanticName: "database", label: "Database", kind: "icon", description: "Persistent relational/vector data store", tags: ["postgres", "data", "storage"], iconName: "Database02Icon" },
  { id: "queue", semanticName: "queue", label: "Queue", kind: "icon", description: "Async queue or broker", tags: ["celery", "broker", "jobs"], iconName: "QueueIcon" },
  { id: "cache", semanticName: "cache", label: "Cache", kind: "icon", description: "Redis or ephemeral cache", tags: ["redis", "memory", "fast"], iconName: "Database02Icon" },
  { id: "worker", semanticName: "worker", label: "Worker", kind: "icon", description: "Background worker", tags: ["celery", "async", "job"], iconName: "Settings01Icon" },
  { id: "ai-model", semanticName: "ai_model", label: "AI model", kind: "icon", description: "Local or hosted model", tags: ["llm", "ollama", "model"], iconName: "AiBrain01Icon" },
  { id: "search", semanticName: "search", label: "Search", kind: "icon", description: "Search provider/index", tags: ["searxng", "index", "query"], iconName: "Search02Icon" },
  { id: "storage", semanticName: "storage", label: "Storage", kind: "icon", description: "Blob/file/object storage", tags: ["files", "bucket", "media"], iconName: "Folder01Icon" },
  { id: "server", semanticName: "server", label: "Server", kind: "icon", description: "Compute host or VPS", tags: ["host", "vps", "compute"], iconName: "ServerStack01Icon" },
  { id: "cloud", semanticName: "cloud", label: "Cloud", kind: "icon", description: "Cloud boundary or managed service", tags: ["network", "managed", "internet"], iconName: "CloudIcon" },
  { id: "process", semanticName: "process", label: "Process", kind: "shape", description: "Generic workflow step", tags: ["step", "task", "workflow"], iconName: "WorkflowSquare03Icon" },
  { id: "decision", semanticName: "decision", label: "Decision", kind: "shape", description: "Branch or decision point", tags: ["branch", "choice", "diamond"], iconName: "DiamondIcon" },
];

const catalogBySemanticName = new Map(CANVAS_LIBRARY_ITEMS.map((item) => [item.semanticName, item]));

function baseElement(id: string, item: CanvasLibraryItem, x: number, y: number, extra: ElementRecord = {}): ElementRecord {
  return {
    id,
    x,
    y,
    angle: 0,
    strokeColor: "#1f2937",
    backgroundColor: "#f8fafc",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    opacity: 100,
    groupIds: [`${id}-group`],
    frameId: null,
    roundness: null,
    seed: 2800,
    version: 1,
    versionNonce: 2800,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    customData: { khanect: { source: "library", libraryItemId: item.id, semanticName: item.semanticName, libraryKind: item.kind } },
    ...extra,
  };
}

function textElement(id: string, item: CanvasLibraryItem, text: string, x: number, y: number, width = 120, height = 28): ElementRecord {
  return baseElement(id, item, x, y, {
    type: "text",
    width,
    height,
    backgroundColor: "transparent",
    text,
    originalText: text,
    fontSize: 16,
    fontFamily: 1,
    textAlign: "center",
    verticalAlign: "middle",
    baseline: 20,
    containerId: null,
    strokeWidth: 1,
  });
}

export function findCanvasLibraryItem(semanticName: string): CanvasLibraryItem | undefined {
  return catalogBySemanticName.get(semanticName.trim().toLowerCase().replace(/[-\s]+/g, "_"));
}

export function filterCanvasLibraryItems(query: string): CanvasLibraryItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return CANVAS_LIBRARY_ITEMS;
  return CANVAS_LIBRARY_ITEMS.filter((item) => [item.label, item.semanticName, item.description, ...item.tags].some((value) => value.toLowerCase().includes(normalized)));
}

export function createLibraryElements(item: CanvasLibraryItem, x = 140, y = 140, idPrefix = `khanect-library-${item.id}-${Date.now()}`): ElementRecord[] {
  const bodyId = `${idPrefix}-body`;
  const labelId = `${idPrefix}-label`;
  const iconText = item.kind === "shape" ? item.label : item.label.slice(0, 2).toUpperCase();
  const bodyType = item.semanticName === "decision" ? "diamond" : item.semanticName === "cloud" ? "ellipse" : "rectangle";
  const body = baseElement(bodyId, item, x, y, {
    type: bodyType,
    width: 120,
    height: 72,
    roundness: bodyType === "rectangle" ? { type: 3 } : null,
    backgroundColor: item.kind === "shape" ? "#ecfeff" : "#eff6ff",
  });
  const mark = textElement(`${idPrefix}-mark`, item, iconText, x + 14, y + 18, 92, 28);
  const label = textElement(labelId, item, item.label, x, y + 82, 120, 28);
  return [body, mark, label];
}

export function buildLibraryScene(item: CanvasLibraryItem, currentScene: CanvasSceneJson | null | undefined, x = 140, y = 140): CanvasSceneJson {
  const currentElements = Array.isArray(currentScene?.elements) ? currentScene.elements : [];
  const currentFiles = currentScene && typeof currentScene.files === "object" && currentScene.files !== null ? currentScene.files : {};
  const currentAppState = currentScene && typeof currentScene.appState === "object" && currentScene.appState !== null ? currentScene.appState : {};
  const currentKhanect = currentScene && typeof currentScene.khanect === "object" && currentScene.khanect !== null ? currentScene.khanect : {};
  return {
    ...(currentScene ?? {}),
    type: "excalidraw",
    version: 2,
    source: "https://khanect.local/canvas/library",
    elements: [...currentElements, ...createLibraryElements(item, x, y)],
    appState: { viewBackgroundColor: "#ffffff", gridModeEnabled: true, ...currentAppState },
    files: currentFiles,
    khanect: { ...currentKhanect, library: { insertedAt: new Date().toISOString(), itemId: item.id, semanticName: item.semanticName } },
  };
}
