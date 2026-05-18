/**
 * Khanect Canvas — Phase 22 shell types.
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
  /** Stored engine-agnostic scene payload to load into the engine. */
  initialScene?: CanvasSceneJson | null;
  /** Shell mode drives read-only vs edit state in the engine. */
  mode?: CanvasShellMode;
  /** Explicit height for the canvas container; defaults to 100% parent. */
  height?: string | number;
  /** Optional className for the outermost wrapper div. */
  className?: string;
}

export interface CanvasPersistenceState {
  scene: CanvasScene | null;
  saveState: CanvasSaveState;
  error: string;
  conflictScene: CanvasScene | null;
  scheduleSave: (scene: CanvasSceneJson) => void;
}
