import type { CanvasSceneJson } from "../api";
import { buildConnectedArrow } from "./smartLayout";
import type React from "react";

export type CanvasTemplateId = "architecture" | "flowchart" | "swimlane" | "roadmap" | "decision-tree" | "action-board";

type ElementRecord = Record<string, unknown>;

type TemplateNode = {
  id: string;
  label: string;
  type: "rectangle" | "ellipse" | "diamond";
  x: number;
  y: number;
  width?: number;
  height?: number;
  backgroundColor?: string;
};

type TemplateConnector = {
  id: string;
  from: string;
  to: string;
  label?: string;
};

type TemplateDefinition = {
  id: CanvasTemplateId;
  label: string;
  description: string;
  nodes: TemplateNode[];
  connectors: TemplateConnector[];
};

export type CanvasTemplateSummary = Pick<TemplateDefinition, "id" | "label" | "description"> & { iconName: string };

const NODE_WIDTH = 150;
const NODE_HEIGHT = 76;

export const TEMPLATE_ICONS: Record<CanvasTemplateId, string> = {
  architecture: "ServerStack01Icon",
  flowchart: "WorkflowSquare03Icon",
  swimlane: "LayoutGridIcon",
  roadmap: "Route02Icon",
  "decision-tree": "GitBranchIcon",
  "action-board": "Task01Icon",
};

const templates: TemplateDefinition[] = [
  {
    id: "architecture",
    label: "Architecture",
    description: "Client, API, queue, worker, model, database starter system map.",
    nodes: [
      { id: "client", label: "Client", type: "rectangle", x: 120, y: 160, backgroundColor: "#eff6ff" },
      { id: "api", label: "API", type: "rectangle", x: 340, y: 160, backgroundColor: "#ecfeff" },
      { id: "queue", label: "Queue", type: "rectangle", x: 560, y: 160, backgroundColor: "#fef3c7" },
      { id: "worker", label: "Worker", type: "rectangle", x: 780, y: 160, backgroundColor: "#f0fdf4" },
      { id: "model", label: "Local AI model", type: "ellipse", x: 780, y: 300, backgroundColor: "#f5f3ff" },
      { id: "database", label: "Postgres + pgvector", type: "rectangle", x: 340, y: 300, backgroundColor: "#f8fafc" },
    ],
    connectors: [
      { id: "client-api", from: "client", to: "api" },
      { id: "api-queue", from: "api", to: "queue" },
      { id: "queue-worker", from: "queue", to: "worker" },
      { id: "worker-model", from: "worker", to: "model" },
      { id: "api-db", from: "api", to: "database" },
    ],
  },
  {
    id: "flowchart",
    label: "Flowchart",
    description: "Start/process/decision/done starter flow.",
    nodes: [
      { id: "start", label: "Start", type: "ellipse", x: 120, y: 180, backgroundColor: "#dcfce7" },
      { id: "process", label: "Process", type: "rectangle", x: 340, y: 180, backgroundColor: "#eff6ff" },
      { id: "decision", label: "Decision?", type: "diamond", x: 560, y: 165, width: 110, height: 110, backgroundColor: "#fef3c7" },
      { id: "done", label: "Done", type: "ellipse", x: 780, y: 180, backgroundColor: "#dcfce7" },
    ],
    connectors: [
      { id: "start-process", from: "start", to: "process" },
      { id: "process-decision", from: "process", to: "decision" },
      { id: "decision-done", from: "decision", to: "done", label: "yes" },
    ],
  },
  {
    id: "swimlane",
    label: "Swimlane",
    description: "Three-lane handoff map for owner/team/system work.",
    nodes: [
      { id: "lane-owner", label: "Owner", type: "rectangle", x: 100, y: 110, width: 180, height: 54, backgroundColor: "#f8fafc" },
      { id: "lane-team", label: "Team", type: "rectangle", x: 100, y: 240, width: 180, height: 54, backgroundColor: "#f8fafc" },
      { id: "lane-system", label: "System", type: "rectangle", x: 100, y: 370, width: 180, height: 54, backgroundColor: "#f8fafc" },
      { id: "brief", label: "Brief", type: "rectangle", x: 350, y: 100, backgroundColor: "#eff6ff" },
      { id: "review", label: "Review", type: "rectangle", x: 570, y: 230, backgroundColor: "#fef3c7" },
      { id: "automate", label: "Automate", type: "rectangle", x: 790, y: 360, backgroundColor: "#ecfeff" },
    ],
    connectors: [
      { id: "brief-review", from: "brief", to: "review" },
      { id: "review-automate", from: "review", to: "automate" },
    ],
  },
  {
    id: "roadmap",
    label: "Roadmap",
    description: "Now/next/later outcome roadmap.",
    nodes: [
      { id: "now", label: "Now", type: "rectangle", x: 120, y: 180, backgroundColor: "#dcfce7" },
      { id: "next", label: "Next", type: "rectangle", x: 360, y: 180, backgroundColor: "#eff6ff" },
      { id: "later", label: "Later", type: "rectangle", x: 600, y: 180, backgroundColor: "#f5f3ff" },
      { id: "risk", label: "Risk / blocker", type: "diamond", x: 840, y: 165, width: 110, height: 110, backgroundColor: "#fee2e2" },
    ],
    connectors: [
      { id: "now-next", from: "now", to: "next" },
      { id: "next-later", from: "next", to: "later" },
      { id: "later-risk", from: "later", to: "risk" },
    ],
  },
  {
    id: "decision-tree",
    label: "Decision tree",
    description: "Choice tree with yes/no branches.",
    nodes: [
      { id: "question", label: "Decision?", type: "diamond", x: 420, y: 90, width: 120, height: 120, backgroundColor: "#fef3c7" },
      { id: "yes", label: "Yes path", type: "rectangle", x: 220, y: 280, backgroundColor: "#dcfce7" },
      { id: "no", label: "No path", type: "rectangle", x: 620, y: 280, backgroundColor: "#fee2e2" },
      { id: "action", label: "Action", type: "rectangle", x: 220, y: 430, backgroundColor: "#eff6ff" },
      { id: "fallback", label: "Fallback", type: "rectangle", x: 620, y: 430, backgroundColor: "#f8fafc" },
    ],
    connectors: [
      { id: "question-yes", from: "question", to: "yes", label: "yes" },
      { id: "question-no", from: "question", to: "no", label: "no" },
      { id: "yes-action", from: "yes", to: "action" },
      { id: "no-fallback", from: "no", to: "fallback" },
    ],
  },
  {
    id: "action-board",
    label: "Action board",
    description: "Backlog/doing/done/blocker board starter.",
    nodes: [
      { id: "backlog", label: "Backlog", type: "rectangle", x: 120, y: 120, width: 170, height: 260, backgroundColor: "#f8fafc" },
      { id: "doing", label: "Doing", type: "rectangle", x: 340, y: 120, width: 170, height: 260, backgroundColor: "#eff6ff" },
      { id: "done", label: "Done", type: "rectangle", x: 560, y: 120, width: 170, height: 260, backgroundColor: "#dcfce7" },
      { id: "blocked", label: "Blocked", type: "rectangle", x: 780, y: 120, width: 170, height: 260, backgroundColor: "#fee2e2" },
    ],
    connectors: [
      { id: "backlog-doing", from: "backlog", to: "doing" },
      { id: "doing-done", from: "doing", to: "done" },
      { id: "doing-blocked", from: "doing", to: "blocked" },
    ],
  },
];

export const CANVAS_TEMPLATES: CanvasTemplateSummary[] = templates.map(({ id, label, description }) => ({ id, label, description, iconName: TEMPLATE_ICONS[id] }));

const templateById = new Map(templates.map((template) => [template.id, template]));

function baseElement(id: string, template: TemplateDefinition, nodeId: string, x: number, y: number, extra: ElementRecord = {}): ElementRecord {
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
    seed: 3100,
    version: 1,
    versionNonce: 3100,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    customData: { khanect: { source: "template", templateId: template.id, templateNodeId: nodeId } },
    ...extra,
  };
}

function textElement(id: string, template: TemplateDefinition, nodeId: string, text: string, x: number, y: number, width: number, height = 32): ElementRecord {
  return baseElement(id, template, nodeId, x, y, {
    type: "text",
    width,
    height,
    text,
    originalText: text,
    fontSize: 16,
    fontFamily: 1,
    textAlign: "center",
    verticalAlign: "middle",
    baseline: 20,
    containerId: null,
    backgroundColor: "transparent",
    strokeWidth: 1,
  });
}

function createTemplateElements(template: TemplateDefinition, xOffset: number, yOffset: number): ElementRecord[] {
  const prefix = `khanect-template-${template.id}-${Date.now()}`;
  const shapes = new Map<string, ElementRecord>();
  const elements: ElementRecord[] = [];

  for (const node of template.nodes) {
    const id = `${prefix}-${node.id}`;
    const width = node.width ?? NODE_WIDTH;
    const height = node.height ?? NODE_HEIGHT;
    const x = node.x + xOffset;
    const y = node.y + yOffset;
    const shape = baseElement(id, template, node.id, x, y, {
      type: node.type,
      width,
      height,
      roundness: node.type === "rectangle" ? { type: 3 } : null,
      backgroundColor: node.backgroundColor ?? "#f8fafc",
    });
    shapes.set(node.id, shape);
    elements.push(shape);
    elements.push(textElement(`${id}-label`, template, node.id, node.label, x + 12, y + Math.max(10, (height - 32) / 2), Math.max(40, width - 24)));
  }

  const connectorElements: ElementRecord[] = [];
  const boundArrowIdsByNode = new Map<string, string[]>();

  for (const connector of template.connectors) {
    const from = shapes.get(connector.from);
    const to = shapes.get(connector.to);
    if (!from || !to) continue;
    const arrow = buildConnectedArrow(`${prefix}-${connector.id}`, from, to, { source: "template", templateId: template.id, from: connector.from, to: connector.to });
    if (typeof arrow.id === "string") {
      boundArrowIdsByNode.set(connector.from, [...(boundArrowIdsByNode.get(connector.from) ?? []), arrow.id]);
      boundArrowIdsByNode.set(connector.to, [...(boundArrowIdsByNode.get(connector.to) ?? []), arrow.id]);
    }
    connectorElements.push(arrow);
    if (connector.label) {
      const x = Number(arrow.x ?? 0) + Number(arrow.width ?? 0) / 2 - 35;
      const y = Number(arrow.y ?? 0) + Number(arrow.height ?? 0) / 2 - 14;
      connectorElements.push(textElement(`${prefix}-${connector.id}-label`, template, connector.id, connector.label, x, y, 70, 28));
    }
  }

  return elements.map((element) => {
    const khanect = typeof element.customData === "object" && element.customData !== null && "khanect" in element.customData && typeof element.customData.khanect === "object" && element.customData.khanect !== null ? element.customData.khanect as ElementRecord : null;
    const nodeId = typeof khanect?.templateNodeId === "string" ? khanect.templateNodeId : null;
    const arrowIds = nodeId ? boundArrowIdsByNode.get(nodeId) : undefined;
    if (!arrowIds?.length || !["rectangle", "ellipse", "diamond"].includes(String(element.type))) return element;
    const existing = Array.isArray(element.boundElements) ? element.boundElements.filter((item) => typeof item === "object" && item !== null) : [];
    return {
      ...element,
      boundElements: [...existing, ...arrowIds.map((id) => ({ id, type: "arrow" }))],
    };
  }).concat(connectorElements);
}

export function buildTemplateScene(templateId: CanvasTemplateId, currentScene: CanvasSceneJson | null | undefined, x = 0, y = 0): CanvasSceneJson {
  const template = templateById.get(templateId);
  if (!template) throw new Error(`Unknown canvas template: ${templateId}`);
  const currentElements = Array.isArray(currentScene?.elements) ? currentScene.elements : [];
  const currentFiles = currentScene && typeof currentScene.files === "object" && currentScene.files !== null ? currentScene.files : {};
  const currentAppState = currentScene && typeof currentScene.appState === "object" && currentScene.appState !== null ? currentScene.appState : {};
  const currentKhanect = currentScene && typeof currentScene.khanect === "object" && currentScene.khanect !== null ? currentScene.khanect : {};
  return {
    ...(currentScene ?? {}),
    type: "excalidraw",
    version: 2,
    source: "https://khanect.local/canvas/template",
    elements: [...currentElements, ...createTemplateElements(template, x, y)],
    appState: { viewBackgroundColor: "#ffffff", gridModeEnabled: true, ...currentAppState },
    files: currentFiles,
    khanect: { ...currentKhanect, template: { insertedAt: new Date().toISOString(), templateId: template.id, label: template.label } },
  };
}
