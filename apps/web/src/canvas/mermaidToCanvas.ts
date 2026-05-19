import type { CanvasSceneJson } from "../api";

export type MermaidConversionResult =
  | { ok: true; scene: CanvasSceneJson; nodeCount: number; edgeCount: number; warnings: string[] }
  | { ok: false; error: string; warnings: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type Direction = "TD" | "TB" | "LR" | "RL" | "BT";
type NodeShape = "rectangle" | "ellipse" | "diamond";

type FlowNode = {
  id: string;
  label: string;
  shape: NodeShape;
};

type FlowEdge = {
  from: string;
  to: string;
  label: string;
  directed: boolean;
};

type ParsedFlowchart = {
  direction: Direction;
  nodes: Map<string, FlowNode>;
  edges: FlowEdge[];
  warnings: string[];
};

type ElementRecord = Record<string, unknown>;

const NODE_WIDTH = 180;
const NODE_HEIGHT = 72;
const DIAMOND_SIZE = 118;
const HORIZONTAL_GAP = 150;
const VERTICAL_GAP = 120;
const START_X = 120;
const START_Y = 120;

const FLOW_HEADER = /^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)\s*$/i;
const EDGE_PATTERN = /^(.+?)\s*(-->|---)(?:\|([^|]+)\|)?\s*(.+?)\s*$/;
const NODE_PATTERN = /^([A-Za-z][\w-]*)(?:\s*(\[[^\]]+\]|\([^)]*\)|\{[^}]+\}))?$/;

function cleanLabel(label: string): string {
  return label.trim().replace(/^['"]|['"]$/g, "").trim();
}

function parseNodeToken(token: string): FlowNode | null {
  const match = token.trim().match(NODE_PATTERN);
  if (!match) return null;

  const rawLabel = match[2] ?? "";
  let shape: NodeShape = "rectangle";
  let label = match[1];

  if (rawLabel) {
    label = cleanLabel(rawLabel.slice(1, -1)) || match[1];
    if (rawLabel.startsWith("(")) shape = "ellipse";
    if (rawLabel.startsWith("{")) shape = "diamond";
  }

  return { id: match[1], label, shape };
}

function upsertNode(nodes: Map<string, FlowNode>, node: FlowNode) {
  const existing = nodes.get(node.id);
  if (!existing || existing.label === existing.id) {
    nodes.set(node.id, node);
    return;
  }
  if (node.label !== node.id || node.shape !== "rectangle") {
    nodes.set(node.id, { ...existing, ...node });
  }
}

function parseFlowchart(source: string): ParsedFlowchart {
  const lines = source
    .split(/\r?\n/)
    .map((line) => line.replace(/%%.*$/, "").trim())
    .filter(Boolean);

  if (lines.length === 0) throw new Error("Mermaid source is empty.");

  const header = lines[0].match(FLOW_HEADER);
  if (!header) {
    throw new Error("Only Mermaid flowchart/graph diagrams with TD, TB, LR, RL, or BT direction are supported.");
  }

  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];
  const warnings: string[] = [];

  for (const line of lines.slice(1)) {
    if (/^(subgraph|end\b|classDef\b|class\b|style\b|click\b)/i.test(line)) {
      warnings.push(`Unsupported Mermaid syntax skipped: ${line}`);
      continue;
    }

    const edgeMatch = line.match(EDGE_PATTERN);
    if (edgeMatch) {
      const from = parseNodeToken(edgeMatch[1]);
      const to = parseNodeToken(edgeMatch[4]);
      if (!from || !to) throw new Error(`Unsupported Mermaid edge syntax: ${line}`);
      upsertNode(nodes, from);
      upsertNode(nodes, to);
      edges.push({ from: from.id, to: to.id, label: cleanLabel(edgeMatch[3] ?? ""), directed: edgeMatch[2] === "-->" });
      continue;
    }

    const node = parseNodeToken(line);
    if (node) {
      upsertNode(nodes, node);
      continue;
    }

    throw new Error(`Unsupported Mermaid syntax: ${line}`);
  }

  if (nodes.size === 0) throw new Error("No supported Mermaid flowchart nodes were found.");

  return { direction: header[1].toUpperCase() as Direction, nodes, edges, warnings };
}

function elementId(prefix: string, index: number, suffix = "") {
  return `khanect-mermaid-${prefix}-${index}${suffix}`;
}

export function isMermaidGeneratedElement(element: unknown): boolean {
  if (!isRecord(element)) return false;
  const customData = element.customData;
  if (!isRecord(customData)) return false;
  const khanect = customData.khanect;
  return isRecord(khanect) && khanect.source === "mermaid";
}

function baseElement(id: string, x: number, y: number, extra: ElementRecord = {}): ElementRecord {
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
    groupIds: [],
    frameId: null,
    roundness: null,
    seed: 1000,
    version: 1,
    versionNonce: 1000,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    customData: { khanect: { source: "mermaid" } },
    ...extra,
  };
}

function textElement(id: string, x: number, y: number, text: string, width: number, height: number, fontSize = 18): ElementRecord {
  return baseElement(id, x, y, {
    type: "text",
    width,
    height,
    text,
    originalText: text,
    fontSize,
    fontFamily: 1,
    textAlign: "center",
    verticalAlign: "middle",
    baseline: Math.round(fontSize * 1.25),
    containerId: null,
    backgroundColor: "transparent",
    strokeWidth: 1,
  });
}

function nodeElement(node: FlowNode, id: string, x: number, y: number): ElementRecord {
  const isDiamond = node.shape === "diamond";
  return baseElement(id, x, y, {
    type: node.shape,
    width: isDiamond ? DIAMOND_SIZE : NODE_WIDTH,
    height: isDiamond ? DIAMOND_SIZE : NODE_HEIGHT,
    roundness: node.shape === "rectangle" ? { type: 3 } : null,
    customData: { khanect: { source: "mermaid", mermaidId: node.id } },
  });
}

function layoutPositions(nodes: FlowNode[], direction: Direction): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  const horizontal = direction === "LR" || direction === "RL";
  const reverse = direction === "RL" || direction === "BT";
  const ordered = reverse ? [...nodes].reverse() : nodes;

  ordered.forEach((node, index) => {
    positions.set(node.id, {
      x: START_X + (horizontal ? index * (NODE_WIDTH + HORIZONTAL_GAP) : 0),
      y: START_Y + (horizontal ? 0 : index * (NODE_HEIGHT + VERTICAL_GAP)),
    });
  });

  return positions;
}

function centerFor(node: FlowNode, position: { x: number; y: number }) {
  const size = node.shape === "diamond" ? DIAMOND_SIZE : NODE_WIDTH;
  const height = node.shape === "diamond" ? DIAMOND_SIZE : NODE_HEIGHT;
  return { x: position.x + size / 2, y: position.y + height / 2 };
}

function edgeElement(edge: FlowEdge, index: number, from: FlowNode, to: FlowNode, positions: Map<string, { x: number; y: number }>): ElementRecord {
  const fromCenter = centerFor(from, positions.get(from.id)!);
  const toCenter = centerFor(to, positions.get(to.id)!);
  const startX = fromCenter.x;
  const startY = fromCenter.y;
  const deltaX = toCenter.x - startX;
  const deltaY = toCenter.y - startY;

  return baseElement(elementId("edge", index), startX, startY, {
    type: edge.directed ? "arrow" : "line",
    width: deltaX,
    height: deltaY,
    backgroundColor: "transparent",
    points: [[0, 0], [deltaX, deltaY]],
    startBinding: null,
    endBinding: null,
    startArrowhead: null,
    endArrowhead: edge.directed ? "arrow" : null,
    customData: { khanect: { source: "mermaid", from: from.id, to: to.id } },
  });
}

function buildScene(parsed: ParsedFlowchart, source: string): CanvasSceneJson {
  const nodes = [...parsed.nodes.values()];
  const positions = layoutPositions(nodes, parsed.direction);
  const elements: ElementRecord[] = [];

  nodes.forEach((node, index) => {
    const position = positions.get(node.id)!;
    const shape = nodeElement(node, elementId("node", index), position.x, position.y);
    elements.push(shape);
    const width = node.shape === "diamond" ? DIAMOND_SIZE - 24 : NODE_WIDTH - 24;
    const height = node.shape === "diamond" ? 44 : 32;
    elements.push(textElement(elementId("node", index, "-label"), position.x + 12, position.y + (node.shape === "diamond" ? 37 : 20), node.label, width, height));
  });

  parsed.edges.forEach((edge, index) => {
    const from = parsed.nodes.get(edge.from)!;
    const to = parsed.nodes.get(edge.to)!;
    elements.push(edgeElement(edge, index, from, to, positions));
    if (edge.label) {
      const fromCenter = centerFor(from, positions.get(from.id)!);
      const toCenter = centerFor(to, positions.get(to.id)!);
      elements.push(textElement(elementId("edge", index, "-label"), (fromCenter.x + toCenter.x) / 2 - 45, (fromCenter.y + toCenter.y) / 2 - 18, edge.label, 90, 28, 14));
    }
  });

  return {
    type: "excalidraw",
    version: 2,
    source: "https://khanect.local/canvas/mermaid",
    elements,
    appState: { viewBackgroundColor: "#ffffff", gridModeEnabled: true },
    files: {},
    khanect: {
      mermaid: {
        source,
        direction: parsed.direction,
        nodeCount: nodes.length,
        edgeCount: parsed.edges.length,
        warnings: parsed.warnings,
      },
    },
  };
}

export function convertMermaidToCanvasScene(source: string): MermaidConversionResult {
  try {
    const parsed = parseFlowchart(source.trim());
    return {
      ok: true,
      scene: buildScene(parsed, source.trim()),
      nodeCount: parsed.nodes.size,
      edgeCount: parsed.edges.length,
      warnings: parsed.warnings,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Mermaid conversion failed.",
      warnings: [],
    };
  }
}

export function mergeMermaidSceneIntoCanvas(currentScene: CanvasSceneJson | null | undefined, mermaidScene: CanvasSceneJson): CanvasSceneJson {
  const currentElements = Array.isArray(currentScene?.elements) ? currentScene.elements : [];
  const mermaidElements = Array.isArray(mermaidScene.elements) ? mermaidScene.elements : [];
  const manualElements = currentElements.filter((element) => !isMermaidGeneratedElement(element));
  const currentFiles = isRecord(currentScene?.files) ? currentScene.files : {};
  const mermaidFiles = isRecord(mermaidScene.files) ? mermaidScene.files : {};
  const currentAppState = isRecord(currentScene?.appState) ? currentScene.appState : {};
  const mermaidAppState = isRecord(mermaidScene.appState) ? mermaidScene.appState : {};

  return {
    ...(currentScene ?? {}),
    ...mermaidScene,
    elements: [...manualElements, ...mermaidElements],
    appState: { ...mermaidAppState, ...currentAppState },
    files: { ...mermaidFiles, ...currentFiles },
  };
}
