/**
 * Khanect Canvas — shell types.
 *
 * Engine-agnostic boundary types. Do NOT leak engine-specific
 * (Excalidraw/tldraw/etc.) types into these public app-level types.
 */

import type { CanvasScene, CanvasSceneJson } from "../api";

/** Engine lifecycle status reported by the host wrapper. */
export type CanvasEngineStatus =
  | "loading"
  | "ready"
  | "error";

/** Durable save state shown in Khanect-owned UI chrome. */
export type CanvasSaveState =
  | "idle"
  | "loading"
  | "saving"
  | "saved"
  | "failed"
  | "conflict";

/** Shell interaction mode for the canvas workspace. */
export type CanvasShellMode =
  | "edit"     // full toolbar + editing enabled
  | "view";    // read-only pan/zoom, editing disabled

/** Khanect-owned tool identifiers mapped to the current engine by CanvasEngineHost. */
export type CanvasToolId =
  | "select"
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "line"
  | "arrow"
  | "text"
  | "draw"
  | "eraser"
  | "hand";

/** Non-tool command requests emitted by Khanect chrome. */
export type CanvasEngineCommand =
  | "delete-selected"
  | "clear"
  | "lock-selected"
  | "unlock-selected";

export type CanvasEngineCommandRequest =
  | { id: number; type: "delete-selected" | "clear" | "lock-selected" | "unlock-selected" }
  | { id: number; type: "replace-scene"; scene: CanvasSceneJson }
  | { id: number; type: "add-image-file"; file: File };

export type CanvasEvidenceRef = {
  /** Evidence type. Known values listed; trailing `| string` allows new API types without compile errors. */
  type: "transcript_segment" | "agenda_chunk" | "decision" | "action_item" | "research_result" | "summary" | string;
  id?: string;
  meetingId?: string;
  label?: string;
  snippet?: string;
  startMs?: number;
  endMs?: number;
  createdAt?: string;
  confidence?: number;
  /** Link status. Trailing `| string` is intentional — server may introduce new statuses. */
  status?: "linked" | "missing" | string;
};

export type CanvasSelectedElement = {
  id: string;
  type?: string;
  text?: string;
  locked?: boolean;
  customData?: Record<string, unknown>;
};

/** Emoji reaction placed on a canvas element by a user. */
export type CanvasReaction = {
  emoji: string;
  userId: string;
  userName?: string;
  createdAt: string;
};

/** Context menu actions available on right-click. */
export type CanvasContextMenuAction =
  | "delete"
  | "lock"
  | "unlock"
  | "add-comment"
  | "set-priority-low"
  | "set-priority-medium"
  | "set-priority-high"
  | "set-priority-critical"
  | "add-reaction"
  | "duplicate"
  | "bring-to-front"
  | "send-to-back";

export type CanvasVisualExportFormat = "png" | "svg";
export type CanvasExportFormat = CanvasVisualExportFormat | "slides" | "markdown";

export type CanvasNavigationCommand = "zoom-in" | "zoom-out" | "zoom-reset" | "zoom-fit" | "focus-element";

export type CanvasExportStatus =
  | { state: "idle" }
  | { state: "exporting"; format: CanvasExportFormat }
  | { state: "success"; format: CanvasExportFormat; message: string }
  | { state: "unavailable"; format?: CanvasExportFormat; message: string }
  | { state: "error"; format?: CanvasExportFormat; message: string };

/** Meeting context shown by Khanect-owned canvas chrome. */
export interface CanvasMeetingContext {
  id: string;
  title: string;
  status?: string;
  startedAt?: string;
}

/** Props for the engine host wrapper component. */
export interface CanvasEngineHostProps {
  /** Called when engine mount/load status changes. */
  onStatusChange?: (status: CanvasEngineStatus) => void;
  /** Called with engine-agnostic scene data after edits. */
  onSceneChange?: (scene: CanvasSceneJson) => void;
  /** Called with honest export status after an export request. */
  onExportStatusChange?: (status: CanvasExportStatus) => void;
  /** Called when engine selection changes, with JSON-safe selected element summaries. */
  onSelectionChange?: (selection: CanvasSelectedElement[]) => void;
  /** Stored engine-agnostic scene payload to load into the engine. */
  initialScene?: CanvasSceneJson | null;
  /** Selected Khanect tool requested by shell chrome. */
  activeTool?: CanvasToolId;
  /** One-shot command requested by shell chrome. */
  command?: CanvasEngineCommandRequest | null;
  /** One-shot export request requested by shell chrome. */
  exportRequest?: { id: number; format: CanvasVisualExportFormat } | null;
  /** One-shot navigation request requested by shell chrome. */
  navigationRequest?: { id: number; type: CanvasNavigationCommand; elementId?: string } | null;
  /** Shell mode drives read-only vs edit state in the engine. */
  mode?: CanvasShellMode;
  /** Explicit height for the canvas container; defaults to 100% parent. */
  height?: string | number;
  /** Optional className for the outermost wrapper div. */
  className?: string;
  /** Optional Map of active multiplayer collaborator cursors. */
  collaborators?: Map<string, any>;
  /** Called when the local user's pointer movements are tracked on the canvas. */
  onPointerUpdate?: (pointer: { x: number; y: number }) => void;
  /** Called when Excalidraw zoom changes. */
  onZoomChange?: (zoom: number) => void;
  /** Called when Excalidraw viewport/camera changes. */
  onViewportChange?: (viewport: { zoom: number; scrollX: number; scrollY: number }) => void;
}

export interface CanvasPersistenceState {
  scene: CanvasScene | null;
  saveState: CanvasSaveState;
  error: string;
  conflictScene: CanvasScene | null;
  scheduleSave: (scene: CanvasSceneJson) => void;
}
