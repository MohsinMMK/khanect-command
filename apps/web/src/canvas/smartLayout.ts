import type { CanvasSceneJson } from "../api";

export type CanvasLayoutDirection = "left-to-right" | "top-down";
export type CanvasSmartOperation = CanvasLayoutDirection | "tidy";

type ElementRecord = Record<string, unknown>;

type Bounds = { x: number; y: number; width: number; height: number };

type MovePlan = { element: ElementRecord; nextX: number; nextY: number; deltaX: number; deltaY: number };

const START_X = 120;
const START_Y = 120;
const HORIZONTAL_GAP = 220;
const VERTICAL_GAP = 150;
const TIDY_GRID = 24;
const generatedSources = new Set(["ai_scene", "mermaid", "canvas_artifact", "template"]);
const shapeTypes = new Set(["rectangle", "ellipse", "diamond"]);

export type CanvasSceneOperationResult = {
  changed: boolean;
  scene: CanvasSceneJson;
  affectedCount: number;
  message: string;
};

function isRecord(value: unknown): value is ElementRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function khanectData(element: ElementRecord): ElementRecord | null {
  const customData = element.customData;
  if (!isRecord(customData)) return null;
  const khanect = customData.khanect;
  return isRecord(khanect) ? khanect : null;
}

function generatedSource(element: ElementRecord): string | null {
  const source = khanectData(element)?.source;
  return typeof source === "string" && generatedSources.has(source) ? source : null;
}

function isGeneratedShape(element: ElementRecord): boolean {
  return typeof element.id === "string" && shapeTypes.has(String(element.type)) && Boolean(generatedSource(element));
}

function boundsFor(element: ElementRecord): Bounds {
  return {
    x: asNumber(element.x),
    y: asNumber(element.y),
    width: Math.max(1, asNumber(element.width, 120)),
    height: Math.max(1, asNumber(element.height, 72)),
  };
}

function centerFor(element: ElementRecord): { x: number; y: number } {
  const bounds = boundsFor(element);
  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
}

export function getIntersectionPoint(
  fromCenter: { x: number; y: number },
  toCenter: { x: number; y: number },
  element: ElementRecord,
  gap: number
): { x: number; y: number } {
  const bounds = boundsFor(element);
  const cx = fromCenter.x;
  const cy = fromCenter.y;
  const tx = toCenter.x;
  const ty = toCenter.y;

  const dx = tx - cx;
  const dy = ty - cy;

  if (Math.hypot(dx, dy) < 1) {
    return { x: cx, y: cy };
  }

  // Ellipse Ray-Casting Math
  if (element.type === "ellipse") {
    const a = bounds.width / 2;
    const b = bounds.height / 2;
    if (a > 0 && b > 0) {
      const denom = Math.sqrt((dx * dx) / (a * a) + (dy * dy) / (b * b));
      const t = 1 / denom;
      const ex = cx + t * dx;
      const ey = cy + t * dy;
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      return { x: ex + ux * gap, y: ey + uy * gap };
    }
  }

  // Rectangle Ray-Casting Math
  const halfW = bounds.width / 2;
  const halfH = bounds.height / 2;
  let t = Number.MAX_VALUE;

  if (dx !== 0) {
    const tx1 = halfW / Math.abs(dx);
    t = Math.min(t, tx1);
  }
  if (dy !== 0) {
    const ty1 = halfH / Math.abs(dy);
    t = Math.min(t, ty1);
  }

  if (t === Number.MAX_VALUE) {
    return { x: cx, y: cy };
  }

  const ex = cx + t * dx;
  const ey = cy + t * dy;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  return { x: ex + ux * gap, y: ey + uy * gap };
}

export function buildConnectedArrow(id: string, from: ElementRecord, to: ElementRecord, khanect: ElementRecord = {}): ElementRecord {
  const fromCenter = centerFor(from);
  const toCenter = centerFor(to);
  const gap = 6;

  const start = getIntersectionPoint(fromCenter, toCenter, from, gap);
  const end = getIntersectionPoint(toCenter, fromCenter, to, gap);

  return {
    id,
    type: "arrow",
    x: start.x,
    y: start.y,
    width: end.x - start.x,
    height: end.y - start.y,
    angle: 0,
    strokeColor: "#1f2937",
    backgroundColor: "transparent",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: null,
    seed: 3200,
    version: 1,
    versionNonce: 3200,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    points: [[0, 0], [end.x - start.x, end.y - start.y]],
    startBinding: typeof from.id === "string" ? { elementId: from.id, focus: 0, gap: 8 } : null,
    endBinding: typeof to.id === "string" ? { elementId: to.id, focus: 0, gap: 8 } : null,
    startArrowhead: null,
    endArrowhead: "arrow",
    customData: { khanect },
  };
}

// ---------------------------------------------------------------------------
// Arrow routing: elbow & bezier path computation
// ---------------------------------------------------------------------------

export type ArrowRoutingMode = "straight" | "elbow" | "bezier";

/**
 * Compute an orthogonal (right-angle) path from start to end.
 * Returns points relative to `start` (i.e. first point is always [0, 0]).
 *
 * @param start       Absolute start point of the arrow.
 * @param end         Absolute end point of the arrow.
 * @param midpointBias Where the 90° turn happens along the primary axis (0–1, default 0.5).
 * @param cornerRadius Offset applied at the turn to soften the corner (default 4).
 */
export function computeElbowPath(
  start: { x: number; y: number },
  end: { x: number; y: number },
  midpointBias = 0.5,
  cornerRadius = 4,
): [number, number][] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  // Clamp bias into valid range
  const bias = Math.max(0, Math.min(1, midpointBias));

  // Choose orientation: start horizontal when |dx| >= |dy|, else vertical-first.
  const horizontalFirst = Math.abs(dx) >= Math.abs(dy);

  if (horizontalFirst) {
    // Horizontal leg → vertical leg
    const turnX = dx * bias;
    const cr = Math.min(cornerRadius, Math.abs(dx) * 0.25, Math.abs(dy) * 0.25);
    const crX = cr * Math.sign(dx || 1);
    const crY = cr * Math.sign(dy || 1);

    return [
      [0, 0],
      [turnX - crX, 0],
      [turnX, crY],
      [turnX, dy - crY],
      [turnX + crX, dy],
      [dx, dy],
    ];
  }

  // Vertical leg → horizontal leg
  const turnY = dy * bias;
  const cr = Math.min(cornerRadius, Math.abs(dx) * 0.25, Math.abs(dy) * 0.25);
  const crX = cr * Math.sign(dx || 1);
  const crY = cr * Math.sign(dy || 1);

  return [
    [0, 0],
    [0, turnY - crY],
    [crX, turnY],
    [dx - crX, turnY],
    [dx, turnY + crY],
    [dx, dy],
  ];
}

/**
 * Compute a cubic-bezier-style multi-point path from start to end.
 * The returned points approximate a cubic Bézier curve so that Excalidraw
 * can render them as a smooth multi-segment line.
 *
 * @param start     Absolute start point.
 * @param end       Absolute end point.
 * @param curvature Perpendicular offset factor for control points (default 0.3).
 * @param segments  Number of linear segments used to approximate the curve (default 16).
 */
export function computeBezierPath(
  start: { x: number; y: number },
  end: { x: number; y: number },
  curvature = 0.3,
  segments = 16,
): [number, number][] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 1) return [[0, 0], [dx, dy]];

  // Unit direction & perpendicular
  const ux = dx / dist;
  const uy = dy / dist;
  const px = -uy; // perpendicular x
  const py = ux;  // perpendicular y

  const offset = dist * curvature;

  // Control points at 1/3 and 2/3 of the distance, offset perpendicularly
  const cp1x = dx / 3 + px * offset;
  const cp1y = dy / 3 + py * offset;
  const cp2x = (2 * dx) / 3 - px * offset;
  const cp2y = (2 * dy) / 3 - py * offset;

  // Sample the cubic Bézier: B(t) = (1-t)³·P0 + 3(1-t)²t·P1 + 3(1-t)t²·P2 + t³·P3
  const points: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const mt3 = mt2 * mt;
    const t2 = t * t;
    const t3 = t2 * t;

    const x = mt3 * 0 + 3 * mt2 * t * cp1x + 3 * mt * t2 * cp2x + t3 * dx;
    const y = mt3 * 0 + 3 * mt2 * t * cp1y + 3 * mt * t2 * cp2y + t3 * dy;
    points.push([x, y]);
  }

  return points;
}

/**
 * Build a connected arrow with a specific routing mode.
 *
 * - `"straight"` delegates to `buildConnectedArrow()`.
 * - `"elbow"` computes an orthogonal right-angle path.
 * - `"bezier"` computes a smooth cubic-bezier approximation.
 *
 * The chosen `routingMode` is persisted in `customData.khanect.routingMode`
 * so that `moveConnector` can recalculate the path on layout changes.
 */
export function buildRoutedArrow(
  id: string,
  from: ElementRecord,
  to: ElementRecord,
  routingMode: ArrowRoutingMode,
  khanect: ElementRecord = {},
): ElementRecord {
  if (routingMode === "straight") {
    // Merge routingMode into khanect metadata even for straight arrows
    return buildConnectedArrow(id, from, to, { ...khanect, routingMode });
  }

  const fromCenter = centerFor(from);
  const toCenter = centerFor(to);
  const gap = 6;

  const start = getIntersectionPoint(fromCenter, toCenter, from, gap);
  const end = getIntersectionPoint(toCenter, fromCenter, to, gap);

  let points: [number, number][];
  let roundness: unknown = null;

  if (routingMode === "elbow") {
    points = computeElbowPath(start, end);
  } else {
    // bezier
    points = computeBezierPath(start, end);
    roundness = { type: 2 };
  }

  // Derive bounding dimensions from the point extremes
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);

  return {
    id,
    type: "arrow",
    x: start.x,
    y: start.y,
    width,
    height,
    angle: 0,
    strokeColor: "#1f2937",
    backgroundColor: "transparent",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness,
    seed: 3200,
    version: 1,
    versionNonce: 3200,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    points,
    startBinding: typeof from.id === "string" ? { elementId: from.id, focus: 0, gap: 8 } : null,
    endBinding: typeof to.id === "string" ? { elementId: to.id, focus: 0, gap: 8 } : null,
    startArrowhead: null,
    endArrowhead: "arrow",
    customData: { khanect: { ...khanect, routingMode } },
  };
}

function generatedKey(element: ElementRecord): string | null {
  const khanect = khanectData(element);
  const direct = khanect?.aiSceneId ?? khanect?.mermaidId ?? khanect?.templateNodeId;
  if (typeof direct === "string") return direct;
  return typeof element.id === "string" ? element.id.replace(/-label$/, "") : null;
}

function associatedShapeId(element: ElementRecord, shapes: ElementRecord[]): string | null {
  if (typeof element.id !== "string") return null;
  const containerId = element.containerId;
  if (typeof containerId === "string" && shapes.some((shape) => shape.id === containerId)) return containerId;
  const labelBase = element.id.replace(/-label$/, "");
  const sameBase = shapes.find((shape) => typeof shape.id === "string" && (shape.id === labelBase || labelBase.startsWith(shape.id)));
  if (sameBase && element.id.endsWith("-label")) return String(sameBase.id);
  const key = generatedKey(element);
  if (key) {
    const sameKey = shapes.find((shape) => generatedKey(shape) === key);
    if (sameKey) return String(sameKey.id);
  }
  const elementCenter = centerFor(element);
  let nearest: { id: string; distance: number } | null = null;
  for (const shape of shapes) {
    if (typeof shape.id !== "string") continue;
    const shapeCenter = centerFor(shape);
    const distance = Math.hypot(elementCenter.x - shapeCenter.x, elementCenter.y - shapeCenter.y);
    if (distance <= 140 && (!nearest || distance < nearest.distance)) nearest = { id: shape.id, distance };
  }
  return nearest?.id ?? null;
}

function bumpVersion(element: ElementRecord): number {
  return typeof element.version === "number" ? element.version + 1 : 1;
}

function moveElement(element: ElementRecord, deltaX: number, deltaY: number): ElementRecord {
  if (deltaX === 0 && deltaY === 0) return element;
  return {
    ...element,
    x: asNumber(element.x) + deltaX,
    y: asNumber(element.y) + deltaY,
    version: bumpVersion(element),
  };
}

function sortShapes(shapes: ElementRecord[], direction: CanvasLayoutDirection): ElementRecord[] {
  return [...shapes].sort((a, b) => {
    const ab = boundsFor(a);
    const bb = boundsFor(b);
    const primary = direction === "left-to-right" ? ab.x - bb.x : ab.y - bb.y;
    if (primary !== 0) return primary;
    const secondary = direction === "left-to-right" ? ab.y - bb.y : ab.x - bb.x;
    if (secondary !== 0) return secondary;
    return String(a.id).localeCompare(String(b.id));
  });
}

function layoutPlans(shapes: ElementRecord[], direction: CanvasLayoutDirection): MovePlan[] {
  return sortShapes(shapes, direction).map((element, index) => {
    const bounds = boundsFor(element);
    const nextX = direction === "left-to-right" ? START_X + index * HORIZONTAL_GAP : START_X;
    const nextY = direction === "top-down" ? START_Y + index * VERTICAL_GAP : START_Y;
    return { element, nextX, nextY, deltaX: nextX - bounds.x, deltaY: nextY - bounds.y };
  });
}

function tidyPlans(shapes: ElementRecord[]): MovePlan[] {
  return sortShapes(shapes, "left-to-right").map((element, index) => {
    const bounds = boundsFor(element);
    const nextX = START_X + index * HORIZONTAL_GAP;
    const snappedY = Math.round(bounds.y / TIDY_GRID) * TIDY_GRID;
    const nextY = Math.max(START_Y, snappedY);
    return { element, nextX, nextY, deltaX: nextX - bounds.x, deltaY: nextY - bounds.y };
  });
}

function applyMovePlans(scene: CanvasSceneJson, plans: MovePlan[], operation: CanvasSmartOperation): CanvasSceneOperationResult {
  const elements = Array.isArray(scene.elements) ? scene.elements : [];
  const shapes = plans.map((plan) => plan.element);
  const moveById = new Map(plans.filter((plan) => typeof plan.element.id === "string").map((plan) => [String(plan.element.id), plan]));
  const movedGeneratedShapeIds = new Set(moveById.keys());
  const labelMoves = new Map<string, MovePlan>();

  for (const element of elements) {
    if (!isRecord(element) || element.type !== "text" || !generatedSource(element)) continue;
    const shapeId = associatedShapeId(element, shapes);
    const plan = shapeId ? moveById.get(shapeId) : undefined;
    if (plan && typeof element.id === "string") labelMoves.set(element.id, plan);
  }

  let changed = false;
  const nextElements = elements.map((element) => {
    if (!isRecord(element) || typeof element.id !== "string") return element;
    const shapePlan = moveById.get(element.id);
    if (shapePlan) {
      const moved = moveElement(element, shapePlan.deltaX, shapePlan.deltaY);
      changed ||= moved !== element;
      return moved;
    }
    const labelPlan = labelMoves.get(element.id);
    if (labelPlan) {
      const moved = moveElement(element, labelPlan.deltaX, labelPlan.deltaY);
      changed ||= moved !== element;
      return moved;
    }
    if ((element.type === "arrow" || element.type === "line") && generatedSource(element)) {
      const moved = moveConnector(element, movedGeneratedShapeIds, plans, elements);
      changed ||= moved !== element;
      return moved;
    }
    return element;
  });

  const nextScene: CanvasSceneJson = {
    ...scene,
    type: scene.type ?? "excalidraw",
    version: scene.version ?? 2,
    elements: nextElements,
    appState: isRecord(scene.appState) ? scene.appState : {},
    files: isRecord(scene.files) ? scene.files : {},
    khanect: {
      ...(isRecord(scene.khanect) ? scene.khanect : {}),
      smartLayout: { operation, affectedCount: plans.length, updatedAt: new Date(0).toISOString() },
    },
  };

  const label = operation === "left-to-right" ? "left-to-right layout" : operation === "top-down" ? "top-down layout" : "tidy";
  return {
    changed,
    scene: changed ? nextScene : scene,
    affectedCount: plans.length,
    message: changed ? `Applied ${label} to ${plans.length} generated object${plans.length === 1 ? "" : "s"}.` : `No position changes needed for ${label}.`,
  };
}

function bindingElementId(binding: unknown): string | null {
  return isRecord(binding) && typeof binding.elementId === "string" ? binding.elementId : null;
}

function movedCenter(plan: MovePlan): { x: number; y: number } {
  const current = centerFor(plan.element);
  return { x: current.x + plan.deltaX, y: current.y + plan.deltaY };
}

function findEndpointPlan(endpointKey: string | null, bindingId: string | null, plans: MovePlan[]): MovePlan | null {
  if (bindingId) {
    const byBinding = plans.find((plan) => plan.element.id === bindingId);
    if (byBinding) return byBinding;
  }
  if (!endpointKey) return null;
  return plans.find((plan) => generatedKey(plan.element) === endpointKey || plan.element.id === endpointKey) ?? null;
}

function findElementInSceneOrPlans(
  key: string | null,
  id: string | null,
  elements: unknown[],
  plans: MovePlan[]
): ElementRecord | null {
  if (id) {
    const inPlans = plans.find((p) => p.element.id === id);
    if (inPlans) return inPlans.element;
    const inScene = elements.find((el): el is ElementRecord => isRecord(el) && el.id === id);
    if (inScene) return inScene;
  }
  if (key) {
    const inPlans = plans.find((p) => generatedKey(p.element) === key || p.element.id === key);
    if (inPlans) return inPlans.element;
    const inScene = elements.find(
      (el): el is ElementRecord => isRecord(el) && (generatedKey(el) === key || el.id === key)
    );
    if (inScene) return inScene;
  }
  return null;
}

function moveConnector(
  element: ElementRecord,
  _movedShapeIds: Set<string>,
  plans: MovePlan[],
  elements: unknown[]
): ElementRecord {
  const khanect = khanectData(element);
  const from = typeof khanect?.from === "string" ? khanect.from : typeof khanect?.fromId === "string" ? khanect.fromId : null;
  const to = typeof khanect?.to === "string" ? khanect.to : typeof khanect?.toId === "string" ? khanect.toId : null;
  const startPlan = findEndpointPlan(from, bindingElementId(element.startBinding), plans);
  const endPlan = findEndpointPlan(to, bindingElementId(element.endBinding), plans);
  if (!startPlan && !endPlan) return element;

  // Detect stored routing mode
  const routingMode: ArrowRoutingMode =
    typeof khanect?.routingMode === "string" &&
    (khanect.routingMode === "elbow" || khanect.routingMode === "bezier")
      ? (khanect.routingMode as ArrowRoutingMode)
      : "straight";

  const fromEl = findElementInSceneOrPlans(from, bindingElementId(element.startBinding), elements, plans);
  const toEl = findElementInSceneOrPlans(to, bindingElementId(element.endBinding), elements, plans);

  if (!fromEl || !toEl) {
    // Fallback if elements not fully mapped
    const currentStart = { x: asNumber(element.x), y: asNumber(element.y) };
    const currentEnd = { x: currentStart.x + asNumber(element.width), y: currentStart.y + asNumber(element.height) };
    const nextStart = startPlan ? movedCenter(startPlan) : currentStart;
    const nextEnd = endPlan ? movedCenter(endPlan) : currentEnd;
    const nextWidth = nextEnd.x - nextStart.x;
    const nextHeight = nextEnd.y - nextStart.y;
    return {
      ...element,
      x: nextStart.x,
      y: nextStart.y,
      width: nextWidth,
      height: nextHeight,
      points: [[0, 0], [nextWidth, nextHeight]],
      version: bumpVersion(element),
    };
  }

  const fromCenter = centerFor(fromEl);
  const nextFromCenter = startPlan ? { x: fromCenter.x + startPlan.deltaX, y: fromCenter.y + startPlan.deltaY } : fromCenter;
  const nextFromEl = startPlan
    ? { ...fromEl, x: asNumber(fromEl.x) + startPlan.deltaX, y: asNumber(fromEl.y) + startPlan.deltaY }
    : fromEl;

  const toCenter = centerFor(toEl);
  const nextToCenter = endPlan ? { x: toCenter.x + endPlan.deltaX, y: toCenter.y + endPlan.deltaY } : toCenter;
  const nextToEl = endPlan
    ? { ...toEl, x: asNumber(toEl.x) + endPlan.deltaX, y: asNumber(toEl.y) + endPlan.deltaY }
    : toEl;

  const gap = 6;
  const nextStart = getIntersectionPoint(nextFromCenter, nextToCenter, nextFromEl, gap);
  const nextEnd = getIntersectionPoint(nextToCenter, nextFromCenter, nextToEl, gap);

  // Recalculate path based on the stored routing mode
  let points: [number, number][];
  let roundness: unknown = element.roundness ?? null;

  if (routingMode === "elbow") {
    points = computeElbowPath(nextStart, nextEnd);
    roundness = null;
  } else if (routingMode === "bezier") {
    points = computeBezierPath(nextStart, nextEnd);
    roundness = { type: 2 };
  } else {
    const nextWidth = nextEnd.x - nextStart.x;
    const nextHeight = nextEnd.y - nextStart.y;
    points = [[0, 0], [nextWidth, nextHeight]];
  }

  // Derive bounding dimensions from point extremes
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const nextWidth = Math.max(...xs) - Math.min(...xs);
  const nextHeight = Math.max(...ys) - Math.min(...ys);

  return {
    ...element,
    x: nextStart.x,
    y: nextStart.y,
    width: nextWidth,
    height: nextHeight,
    roundness,
    points,
    version: bumpVersion(element),
  };
}

function generatedShapes(scene: CanvasSceneJson): ElementRecord[] {
  const elements = Array.isArray(scene.elements) ? scene.elements : [];
  return elements.filter((element): element is ElementRecord => isRecord(element) && isGeneratedShape(element));
}

export function autoLayoutCanvasScene(scene: CanvasSceneJson | null | undefined, direction: CanvasLayoutDirection): CanvasSceneOperationResult {
  const currentScene = scene ?? {};
  const shapes = generatedShapes(currentScene);
  if (!shapes.length) {
    return { changed: false, scene: currentScene, affectedCount: 0, message: "No generated diagram objects found to auto-layout." };
  }
  return applyMovePlans(currentScene, layoutPlans(shapes, direction), direction);
}

export function tidyCanvasScene(scene: CanvasSceneJson | null | undefined): CanvasSceneOperationResult {
  const currentScene = scene ?? {};
  const shapes = generatedShapes(currentScene);
  if (!shapes.length) {
    return { changed: false, scene: currentScene, affectedCount: 0, message: "No generated diagram objects found to tidy." };
  }
  return applyMovePlans(currentScene, tidyPlans(shapes), "tidy");
}
