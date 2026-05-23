/**
 * Khanect Canvas — Excalidraw engine host.
 *
 * Wraps @excalidraw/excalidraw behind Khanect-owned props.
 * Keeps engine-specific imports isolated to this file.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isRecord, triggerDownload } from "./canvasUtils";
import { CaptureUpdateAction, Excalidraw, MainMenu, exportToBlob, exportToSvg } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI, ToolType } from "@excalidraw/excalidraw/types";
import { useTheme } from "next-themes";

import { HugeiconsIcon } from "@hugeicons/react";
import { AlertDiamondIcon, Loading03Icon } from "@hugeicons/core-free-icons";

// Excalidraw ships its own CSS; import here so it stays scoped to this wrapper.
import "@excalidraw/excalidraw/index.css";

import { addImageFileToCanvas } from "./imageIngestion";
import type { CanvasEngineHostProps, CanvasEngineStatus, CanvasSelectedElement, CanvasToolId } from "./canvasTypes";
import type { CanvasSceneJson } from "../api";

class CanvasEngineErrorBoundary extends React.Component<
  { onError: () => void; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Khanect Canvas engine failed to load", error, info.componentStack);
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const KHANECT_EXCALIDRAW_UI_OPTIONS = {
  tools: {
    image: false,
  },
  canvasActions: {
    export: false,
    loadScene: false,
    saveToActiveFile: false,
    toggleTheme: false,
    changeViewBackgroundColor: false,
    saveAsImage: false,
    clearCanvas: false,
  },
} as const;

const renderNoTopRightUi = () => null;

const toolMap: Record<CanvasToolId, ToolType> = {
  select: "selection",
  rectangle: "rectangle",
  diamond: "diamond",
  ellipse: "ellipse",
  line: "line",
  arrow: "arrow",
  text: "text",
  draw: "freedraw",
  eraser: "eraser",
  hand: "hand",
};

function triggerSvgDownload(svg: SVGSVGElement, filename: string) {
  const blob = new Blob([svg.outerHTML], { type: "image/svg+xml" });
  triggerDownload(blob, filename);
}

function appStateForPersistence(appState: unknown) {
  if (!isRecord(appState)) return {};
  const { collaborators: _collaborators, ...serializableAppState } = appState;
  return serializableAppState;
}

export function pruneOrphanedFiles(elements: unknown, files: unknown): Record<string, unknown> {
  if (!Array.isArray(elements) || !isRecord(files)) return {};

  const referencedFileIds = new Set<string>();
  for (const element of elements) {
    if (isRecord(element) && typeof element.fileId === "string") {
      referencedFileIds.add(element.fileId);
    }
  }

  const prunedFiles: Record<string, unknown> = {};
  for (const fileId of Object.keys(files)) {
    if (referencedFileIds.has(fileId)) {
      prunedFiles[fileId] = files[fileId];
    }
  }
  return prunedFiles;
}

function selectedElementsForShell(elements: unknown, appState: unknown): CanvasSelectedElement[] {
  if (!Array.isArray(elements) || !isRecord(appState) || !isRecord(appState.selectedElementIds)) return [];
  const selectedIds = new Set(Object.keys(appState.selectedElementIds));
  if (!selectedIds.size) return [];
  return elements
    .filter((element): element is Record<string, unknown> => isRecord(element) && typeof element.id === "string" && selectedIds.has(element.id))
    .map((element) => ({
      id: String(element.id),
      type: typeof element.type === "string" ? element.type : undefined,
      text: typeof element.text === "string" ? element.text : undefined,
      locked: typeof element.locked === "boolean" ? element.locked : false,
      customData: isRecord(element.customData) ? element.customData : undefined,
    }));
}

function stableSceneKey(value: unknown) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(Date.now());
  }
}

function normalizeInitialScene(scene: CanvasSceneJson) {
  const elements = Array.isArray(scene.elements) ? scene.elements : [];
  const files = isRecord(scene.files) ? scene.files : {};
  const appState = isRecord(scene.appState) ? scene.appState : {};

  return {
    ...scene,
    elements,
    files,
    appState: {
      ...appState,
      viewBackgroundColor: "transparent",
      collaborators: new Map(),
    },
  };
}

export const CanvasEngineHost: React.FC<CanvasEngineHostProps> = ({
  onStatusChange,
  onSceneChange,
  onExportStatusChange,
  onSelectionChange,
  initialScene,
  activeTool = "select",
  command,
  exportRequest,
  navigationRequest,
  mode = "edit",
  height = "100%",
  className,
  collaborators,
  onPointerUpdate,
  onZoomChange,
  onViewportChange,
}) => {
  const { theme } = useTheme();
  const excalidrawTheme = theme === "dark" ? "dark" : "light";
  const [excalidrawAPI, setExcalidrawAPI] =
    useState<ExcalidrawImperativeAPI | null>(null);
  const [status, setStatus] = useState<CanvasEngineStatus>("loading");
  const lastSceneKeyRef = useRef<string>("");
  const lastSelectionKeyRef = useRef<string>("");
  const lastZoomRef = useRef<number | null>(null);
  const lastViewportKeyRef = useRef<string>("");
  const initialData = useMemo(
    () => initialScene ? normalizeInitialScene(initialScene) : undefined,
    [initialScene],
  );

  // Keep parent shell in sync so header badges reflect engine state.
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
      const nextScene = {
        elements,
        appState: appStateForPersistence(appState),
        files: pruneOrphanedFiles(elements, files),
      };
      const nextSceneKey = stableSceneKey(nextScene);
      if (nextSceneKey !== lastSceneKeyRef.current) {
        lastSceneKeyRef.current = nextSceneKey;
        onSceneChange?.(nextScene);
      }

      const appStateRecord = isRecord(appState) ? appState : {};
      const zoom = isRecord(appStateRecord.zoom) && typeof appStateRecord.zoom.value === "number" ? appStateRecord.zoom.value : 1;
      const scrollX = typeof appStateRecord.scrollX === "number" ? appStateRecord.scrollX : 0;
      const scrollY = typeof appStateRecord.scrollY === "number" ? appStateRecord.scrollY : 0;
      if (zoom !== lastZoomRef.current) {
        lastZoomRef.current = zoom;
        onZoomChange?.(zoom);
      }
      const viewportKey = `${zoom}:${scrollX}:${scrollY}`;
      if (viewportKey !== lastViewportKeyRef.current) {
        lastViewportKeyRef.current = viewportKey;
        onViewportChange?.({ zoom, scrollX, scrollY });
      }

      const selectedElements = selectedElementsForShell(elements, appState);
      const nextSelectionKey = stableSceneKey(selectedElements);
      if (nextSelectionKey !== lastSelectionKeyRef.current) {
        lastSelectionKeyRef.current = nextSelectionKey;
        onSelectionChange?.(selectedElements);
      }
    },
    [onSceneChange, onSelectionChange, onViewportChange, onZoomChange],
  );

  useEffect(() => {
    if (!excalidrawAPI || mode === "view") return;
    excalidrawAPI.setActiveTool({ type: toolMap[activeTool] });
  }, [activeTool, excalidrawAPI, mode]);

  useEffect(() => {
    if (!excalidrawAPI || !command || mode === "view") return;

    if (command.type === "clear") {
      excalidrawAPI.resetScene();
      return;
    }

    if (command.type === "replace-scene") {
      const nextScene = normalizeInitialScene(command.scene);
      // as never crosses Excalidraw's strict internal type boundary.
      // Excalidraw expects readonly ExcalidrawElement[], Partial<AppState>, and BinaryFileData[];
      // our scene JSON carries unknown-shaped data from the API persistence layer.
      if (isRecord(nextScene.files)) {
        excalidrawAPI.addFiles(Object.values(nextScene.files) as never);
      }
      excalidrawAPI.updateScene({
        elements: nextScene.elements as never,
        appState: nextScene.appState as never,
        collaborators: new Map(),
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      return;
    }

    if (command.type === "add-image-file") {
      void addImageFileToCanvas(excalidrawAPI, command.file).then((result) => {
        if (!result.ok) {
          excalidrawAPI.setToast({ message: result.error });
          return;
        }
        onSceneChange?.(result.scene);
        excalidrawAPI.setToast({ message: "Image added to Khanect Canvas." });
      });
      return;
    }

    if (command.type === "lock-selected" || command.type === "unlock-selected") {
      const lockValue = command.type === "lock-selected";
      const selectedIds = excalidrawAPI.getAppState().selectedElementIds;
      const selectedIdSet = new Set(Object.keys(selectedIds));

      if (selectedIdSet.size === 0) {
        excalidrawAPI.setToast({ message: "Select objects first, then lock/unlock." });
        return;
      }

      const elements = excalidrawAPI
        .getSceneElementsIncludingDeleted()
        .map((element) => selectedIdSet.has(element.id) ? { ...element, locked: lockValue } : element);

      excalidrawAPI.updateScene({
        elements,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      excalidrawAPI.setToast({ message: lockValue ? "Selected objects locked." : "Selected objects unlocked." });
      return;
    }

    // Delete-selected: soft-delete currently selected elements.
    if (command.type !== "delete-selected") return;

    const selectedIds = excalidrawAPI.getAppState().selectedElementIds;
    const selectedIdSet = new Set(Object.keys(selectedIds));

    if (selectedIdSet.size === 0) {
      excalidrawAPI.setToast({ message: "Select objects first, then delete." });
      return;
    }

    const elements = excalidrawAPI
      .getSceneElementsIncludingDeleted()
      .map((element) => selectedIdSet.has(element.id) ? { ...element, isDeleted: true } : element);

    excalidrawAPI.updateScene({
      elements,
      appState: { selectedElementIds: {} },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
  }, [command, excalidrawAPI, mode, onSceneChange]);

  useEffect(() => {
    if (!excalidrawAPI || !navigationRequest) return;

    if (navigationRequest.type === "zoom-fit") {
      excalidrawAPI.scrollToContent(excalidrawAPI.getSceneElements(), { fitToViewport: true, animate: true });
      return;
    }

    if (navigationRequest.type === "focus-element" && navigationRequest.elementId) {
      const targetElement = excalidrawAPI.getSceneElements().find((el) => el.id === navigationRequest.elementId);
      if (targetElement) {
        excalidrawAPI.scrollToContent([targetElement], { fitToViewport: true, animate: true });
      }
      return;
    }

    const appState = excalidrawAPI.getAppState() as unknown as Record<string, unknown>;
    const zoom = isRecord(appState.zoom) && typeof appState.zoom.value === "number" ? appState.zoom.value : 1;
    const nextZoom = navigationRequest.type === "zoom-reset"
      ? 1
      : Math.min(3, Math.max(0.25, zoom + (navigationRequest.type === "zoom-in" ? 0.1 : -0.1)));

    // NormalizedZoomValue is a branded number type (number & { _brand: "normalizedZoom" }).
    // Cast via never since the brand is not exported from @excalidraw/excalidraw.
    excalidrawAPI.updateScene({
      appState: { zoom: { value: nextZoom } } as never,
    });
    lastZoomRef.current = nextZoom;
    onZoomChange?.(nextZoom);
    const nextViewport = {
      zoom: nextZoom,
      scrollX: typeof appState.scrollX === "number" ? appState.scrollX : 0,
      scrollY: typeof appState.scrollY === "number" ? appState.scrollY : 0,
    };
    lastViewportKeyRef.current = `${nextViewport.zoom}:${nextViewport.scrollX}:${nextViewport.scrollY}`;
    onViewportChange?.(nextViewport);
  }, [excalidrawAPI, navigationRequest, onViewportChange, onZoomChange]);

  useEffect(() => {
    if (!excalidrawAPI || !collaborators) return;
    excalidrawAPI.updateScene({
      collaborators: collaborators as never,
    });
  }, [excalidrawAPI, collaborators]);

  useEffect(() => {
    if (!excalidrawAPI || !exportRequest) return;

    const exportScene = async () => {
      const format = exportRequest.format;
      const elements = excalidrawAPI.getSceneElements();

      if (elements.length === 0) {
        onExportStatusChange?.({
          state: "unavailable",
          format,
          message: "Draw something before exporting Khanect Canvas.",
        });
        return;
      }

      onExportStatusChange?.({ state: "exporting", format });

      try {
        const appState = {
          ...excalidrawAPI.getAppState(),
          exportBackground: true,
          viewBackgroundColor: "#ffffff",
        };
        const files = excalidrawAPI.getFiles();
        const filename = `khanect-canvas-${new Date().toISOString().slice(0, 10)}.${format}`;

        if (format === "png") {
          const blob = await exportToBlob({ elements, appState, files, mimeType: "image/png" });
          triggerDownload(blob, filename);
        } else {
          const svg = await exportToSvg({ elements, appState, files });
          triggerSvgDownload(svg, filename);
        }

        onExportStatusChange?.({
          state: "success",
          format,
          message: `${format.toUpperCase()} export started. Check downloads if browser allows it.`,
        });
      } catch (error) {
        onExportStatusChange?.({
          state: "error",
          format,
          message: error instanceof Error ? error.message : "Canvas export failed.",
        });
      }
    };

    void exportScene();
  }, [excalidrawAPI, exportRequest, onExportStatusChange]);

  const viewModeEnabled = mode === "view";
  const overlayIcon = status === "loading" ? Loading03Icon : AlertDiamondIcon;
  const overlayTitle = status === "loading" ? "Opening whiteboard engine…" : "Whiteboard engine paused";
  const overlayBody = status === "loading"
    ? "Khanect is loading the drawing surface and saved scene."
    : "Canvas controls remain visible, but drawing is disabled until the Excalidraw engine recovers. Refresh or capture console details for support.";

  return (
    <div
      className={className}
      style={{
        height,
        width: "100%",
        position: "relative",
      }}
      data-khanect-canvas-host=""
      data-canvas-status={status}
    >
      {/* Status label for Khanect chrome to read visually if needed */}
      {status !== "ready" && (
        <div
          role={status === "error" ? "alert" : "status"}
          aria-live="polite"
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)",
            color: "#334155",
            fontSize: 14,
            zIndex: 1,
            padding: 24,
          }}
        >
          <div
            style={{
              maxWidth: 360,
              border: "1px solid rgba(148, 163, 184, 0.45)",
              borderRadius: 24,
              background: "rgba(255, 255, 255, 0.86)",
              boxShadow: "0 24px 80px rgba(15, 23, 42, 0.14)",
              padding: "22px 24px",
              textAlign: "center",
              backdropFilter: "blur(16px)",
            }}
          >
            <strong style={{ display: "block", color: "#0f172a", fontSize: 16, marginBottom: 6 }}>
              <HugeiconsIcon icon={overlayIcon} size={18} style={{ display: "inline", marginRight: 6, verticalAlign: "middle" }} />
              {overlayTitle}
            </strong>
            <span style={{ display: "block", lineHeight: 1.5 }}>
              {overlayBody}
            </span>
          </div>
        </div>
      )}

      <CanvasEngineErrorBoundary onError={handleError}>
        <Excalidraw
          excalidrawAPI={handleMount}
          initialData={initialData as never}
          onChange={handleSceneChange}
          onPointerUpdate={(payload) => {
            if (mode !== "view" && payload.pointer) {
              onPointerUpdate?.(payload.pointer);
            }
          }}
          viewModeEnabled={viewModeEnabled}
          zenModeEnabled={false}
          gridModeEnabled={false}
          theme={excalidrawTheme}
          UIOptions={KHANECT_EXCALIDRAW_UI_OPTIONS}
          renderTopRightUI={renderNoTopRightUi}
          detectScroll={false}
        >
          <MainMenu />
        </Excalidraw>
      </CanvasEngineErrorBoundary>
    </div>
  );
};
