/**
 * Khanect Canvas — Phase 22 Excalidraw engine host.
 *
 * Wraps @excalidraw/excalidraw behind Khanect-owned props.
 * Keeps engine-specific imports isolated to this file.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Excalidraw } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

// Excalidraw ships its own CSS; import here so it stays scoped to this wrapper.
import "@excalidraw/excalidraw/index.css";

import type { CanvasEngineHostProps, CanvasEngineStatus } from "./canvasTypes";

class CanvasEngineErrorBoundary extends React.Component<
  { onError: () => void; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export const CanvasEngineHost: React.FC<CanvasEngineHostProps> = ({
  onStatusChange,
  onSceneChange,
  initialScene,
  mode = "edit",
  height = "100%",
  className,
}) => {
  const [excalidrawAPI, setExcalidrawAPI] =
    useState<ExcalidrawImperativeAPI | null>(null);
  const [status, setStatus] = useState<CanvasEngineStatus>("loading");

  // Bubble status changes up to Khanect shell.
  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  // Mark ready once Excalidraw fires its imperative API callback.
  const handleMount = useCallback(
    (api: ExcalidrawImperativeAPI) => {
      setExcalidrawAPI(api);
      setStatus("ready");
    },
    [],
  );

  // Catch render errors (Excalidraw does not expose an onError prop, but
  // a React error boundary in the parent shell will catch throws).
  const handleError = useCallback(() => {
    setStatus("error");
  }, []);

  const handleSceneChange = useCallback(
    (elements: unknown, appState: unknown, files: unknown) => {
      onSceneChange?.({ elements, appState, files });
    },
    [onSceneChange],
  );

  const viewModeEnabled = mode === "view";

  return (
    <div
      className={className}
      style={{ height, width: "100%", position: "relative" }}
      data-khanect-canvas-host=""
      data-canvas-status={status}
    >
      {/* Status label for Khanect chrome to read visually if needed */}
      {status !== "ready" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "var(--color-surface, #f8f9fa)",
            color: "var(--color-muted, #6c757d)",
            fontSize: 14,
            zIndex: 1,
          }}
        >
          {status === "loading"
            ? "Loading canvas…"
            : "Canvas engine failed to load."}
        </div>
      )}

      <CanvasEngineErrorBoundary onError={handleError}>
        <Excalidraw
          excalidrawAPI={handleMount}
          initialData={initialScene ? (initialScene as never) : undefined}
          onChange={handleSceneChange}
          viewModeEnabled={viewModeEnabled}
          zenModeEnabled={false}
          gridModeEnabled={true}
          UIOptions={{
            // Phase 22: minimal toolbar, no footer, hide canvas-actions
            canvasActions: {
              export: false,
              loadScene: false,
              saveToActiveFile: false,
              toggleTheme: false,
              changeViewBackgroundColor: false,
              saveAsImage: false,
              clearCanvas: false,
            },
          }}
        />
      </CanvasEngineErrorBoundary>
    </div>
  );
};
