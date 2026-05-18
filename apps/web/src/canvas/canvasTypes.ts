/**
 * Khanect Canvas — Phase 22 shell types.
 *
 * Engine-agnostic boundary types. Do NOT leak engine-specific
 * (Excalidraw/tldraw/etc.) types into these public app-level types.
 */

/** Engine lifecycle status reported by the host wrapper. */
export type CanvasEngineStatus =
  | "loading"
  | "ready"
  | "error";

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
  /** Shell mode drives read-only vs edit state in the engine. */
  mode?: CanvasShellMode;
  /** Explicit height for the canvas container; defaults to 100% parent. */
  height?: string | number;
  /** Optional className for the outermost wrapper div. */
  className?: string;
}
