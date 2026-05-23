import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CanvasEngineHost } from "./CanvasEngineHost";
const mockApi = vi.hoisted(() => ({
  updateScene: vi.fn(),
  resetScene: vi.fn(),
  getSceneElementsIncludingDeleted: vi.fn(() => []),
  getSceneElements: vi.fn(() => []),
  getAppState: vi.fn(() => ({ selectedElementIds: {}, width: 1000, height: 800, scrollX: 0, scrollY: 0 })),
  getFiles: vi.fn(() => ({})),
  setActiveTool: vi.fn(),
  setToast: vi.fn(),
  addFiles: vi.fn(),
  scrollToContent: vi.fn(),
}));

const exportMocks = vi.hoisted(() => ({
  exportToBlob: vi.fn(async () => new Blob(["png"], { type: "image/png" })),
  exportToSvg: vi.fn(async () => document.createElementNS("http://www.w3.org/2000/svg", "svg")),
}));

const mockTheme = vi.hoisted(() => ({
  theme: "light",
  setTheme: vi.fn(),
}));

vi.mock("next-themes", () => ({
  useTheme: () => mockTheme,
}));

let latestProps: { initialData?: unknown; UIOptions?: unknown; renderTopRightUI?: unknown; detectScroll?: unknown; children?: unknown; theme?: string; onChange?: (elements: unknown, appState: unknown, files: unknown) => void } | null = null;

vi.mock("@excalidraw/excalidraw", async () => {
  const React = await import("react");

  return {
    CaptureUpdateAction: { IMMEDIATELY: "IMMEDIATELY" },
    exportToBlob: exportMocks.exportToBlob,
    exportToSvg: exportMocks.exportToSvg,
    MainMenu: () => <div data-testid="excalidraw-main-menu-override" />,
    Excalidraw: (props: { excalidrawAPI: (api: typeof mockApi) => void; onChange?: (elements: unknown, appState: unknown, files: unknown) => void; initialData?: unknown; UIOptions?: unknown; renderTopRightUI?: unknown; detectScroll?: unknown; children?: unknown; theme?: string }) => {
      latestProps = props;
      React.useEffect(() => {
        props.excalidrawAPI(mockApi);
      }, [props.excalidrawAPI]);
      return <div data-testid="excalidraw">{props.children as React.ReactNode}</div>;
    },
  };
});
vi.mock("@excalidraw/excalidraw/index.css", () => ({}));

describe("CanvasEngineHost image persistence/export behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    latestProps = null;
    mockApi.getSceneElements.mockReturnValue([]);
    mockApi.getSceneElementsIncludingDeleted.mockReturnValue([]);
    mockApi.getFiles.mockReturnValue({});
    mockApi.getAppState.mockReturnValue({ selectedElementIds: {}, width: 1000, height: 800, scrollX: 0, scrollY: 0 });
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
  });

  it("reports ready when Excalidraw provides its imperative API", async () => {
    const onStatusChange = vi.fn();

    render(<CanvasEngineHost onStatusChange={onStatusChange} />);
    await act(async () => {});

    expect(onStatusChange).toHaveBeenCalledWith("ready");
  });

  it("dedupes identical scene updates to prevent Excalidraw persistence loops", () => {
    const onSceneChange = vi.fn();
    const onSelectionChange = vi.fn();
    const elements = [{ id: "rect", type: "rectangle" }];
    const appState = { selectedElementIds: { rect: true } };

    render(<CanvasEngineHost onSceneChange={onSceneChange} onSelectionChange={onSelectionChange} />);
    act(() => {
      latestProps?.onChange?.(elements, appState, {});
      latestProps?.onChange?.(elements, appState, {});
    });

    expect(onSceneChange).toHaveBeenCalledTimes(1);
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
  });

  it("normalizes initial scene files for refresh persistence", () => {
    render(<CanvasEngineHost initialScene={{ elements: [{ id: "img", type: "image", fileId: "file-1" }], appState: {}, files: { "file-1": { id: "file-1", mimeType: "image/png", dataURL: "data:image/png;base64,abc", created: 1 } } }} />);

    expect(latestProps?.initialData).toEqual(expect.objectContaining({
      files: expect.objectContaining({ "file-1": expect.objectContaining({ dataURL: "data:image/png;base64,abc" }) }),
    }));
  });

  it("preserves files when replacing scenes", async () => {
    render(<CanvasEngineHost command={{ id: 1, type: "replace-scene", scene: { elements: [{ id: "img", type: "image", fileId: "file-1" }], appState: {}, files: { "file-1": { id: "file-1" } } } }} />);

    await act(async () => {});

    expect(mockApi.updateScene).toHaveBeenCalledWith(expect.objectContaining({
      elements: [expect.objectContaining({ id: "img" })],
      appState: expect.any(Object),
      collaborators: expect.any(Map),
    }));
  });

  it("hydrates library scene elements for reload", async () => {
    render(<CanvasEngineHost initialScene={{ elements: [{ id: "lib", type: "rectangle", customData: { khanect: { source: "library", semanticName: "api" } } }], appState: {}, files: {} }} />);

    expect(latestProps?.initialData).toEqual(expect.objectContaining({
      elements: [expect.objectContaining({ id: "lib", customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "library", semanticName: "api" }) }) })],
    }));
  });

  it("disables Excalidraw default chrome that conflicts with Khanect-owned canvas controls", () => {
    render(<CanvasEngineHost />);

    expect(latestProps?.UIOptions).toEqual(expect.objectContaining({
      tools: { image: false },
      canvasActions: expect.objectContaining({
        export: false,
        loadScene: false,
        saveToActiveFile: false,
        saveAsImage: false,
        clearCanvas: false,
      }),
    }));
    expect(latestProps?.renderTopRightUI).toEqual(expect.any(Function));
    expect(latestProps?.detectScroll).toBe(false);
  });

  it("maps shell active tools to Excalidraw unless view mode is enabled", () => {
    const { rerender } = render(<CanvasEngineHost activeTool="rectangle" />);

    expect(mockApi.setActiveTool).toHaveBeenCalledWith({ type: "rectangle" });

    mockApi.setActiveTool.mockClear();
    rerender(<CanvasEngineHost activeTool="arrow" mode="view" />);

    expect(mockApi.setActiveTool).not.toHaveBeenCalled();
  });

  it("executes clear commands through the engine reset API", async () => {
    render(<CanvasEngineHost command={{ id: 10, type: "clear" }} />);
    await act(async () => {});

    expect(mockApi.resetScene).toHaveBeenCalledTimes(1);
  });

  it("shows an honest delete toast when no objects are selected", async () => {
    mockApi.getAppState.mockReturnValue({ selectedElementIds: {}, width: 1000, height: 800, scrollX: 0, scrollY: 0 });

    render(<CanvasEngineHost command={{ id: 11, type: "delete-selected" }} />);
    await act(async () => {});

    expect(mockApi.setToast).toHaveBeenCalledWith({ message: "Select objects first, then delete." });
    expect(mockApi.updateScene).not.toHaveBeenCalled();
  });

  it("marks selected objects deleted and clears selection", async () => {
    mockApi.getAppState.mockReturnValue({ selectedElementIds: { rect: true }, width: 1000, height: 800, scrollX: 0, scrollY: 0 });
    mockApi.getSceneElementsIncludingDeleted.mockReturnValue([
      { id: "rect", type: "rectangle" },
      { id: "text", type: "text" },
    ] as never);

    render(<CanvasEngineHost command={{ id: 12, type: "delete-selected" }} />);
    await act(async () => {});

    expect(mockApi.updateScene).toHaveBeenCalledWith(expect.objectContaining({
      elements: [
        expect.objectContaining({ id: "rect", isDeleted: true }),
        expect.objectContaining({ id: "text" }),
      ],
      appState: { selectedElementIds: {} },
      captureUpdate: "IMMEDIATELY",
    }));
  });

  it("routes zoom-fit to Excalidraw scrollToContent", async () => {
    const elements = [{ id: "rect", type: "rectangle" }];
    mockApi.getSceneElements.mockReturnValue(elements as never);

    render(<CanvasEngineHost navigationRequest={{ id: 20, type: "zoom-fit" }} />);
    await act(async () => {});

    expect(mockApi.scrollToContent).toHaveBeenCalledWith(elements, { fitToViewport: true, animate: true });
  });

  it("clamps zoom commands and resets zoom through updateScene", async () => {
    const { rerender } = render(<CanvasEngineHost navigationRequest={{ id: 21, type: "zoom-in" }} />);
    await act(async () => {});
    expect(mockApi.updateScene).toHaveBeenLastCalledWith({ appState: { zoom: { value: 1.1 } } });

    mockApi.getAppState.mockReturnValue({ selectedElementIds: {}, zoom: { value: 3 }, width: 1000, height: 800, scrollX: 0, scrollY: 0 } as never);
    rerender(<CanvasEngineHost navigationRequest={{ id: 22, type: "zoom-in" }} />);
    await act(async () => {});
    expect(mockApi.updateScene).toHaveBeenLastCalledWith({ appState: { zoom: { value: 3 } } });

    mockApi.getAppState.mockReturnValue({ selectedElementIds: {}, zoom: { value: 0.25 }, width: 1000, height: 800, scrollX: 0, scrollY: 0 } as never);
    rerender(<CanvasEngineHost navigationRequest={{ id: 23, type: "zoom-out" }} />);
    await act(async () => {});
    expect(mockApi.updateScene).toHaveBeenLastCalledWith({ appState: { zoom: { value: 0.25 } } });

    mockApi.getAppState.mockReturnValue({ selectedElementIds: {}, zoom: { value: 2 }, width: 1000, height: 800, scrollX: 0, scrollY: 0 } as never);
    rerender(<CanvasEngineHost navigationRequest={{ id: 24, type: "zoom-reset" }} />);
    await act(async () => {});
    expect(mockApi.updateScene).toHaveBeenLastCalledWith({ appState: { zoom: { value: 1 } } });
  });

  it("reports unavailable instead of exporting an empty scene", async () => {
    const onExportStatusChange = vi.fn();
    mockApi.getSceneElements.mockReturnValue([]);

    render(<CanvasEngineHost exportRequest={{ id: 30, format: "png" }} onExportStatusChange={onExportStatusChange} />);
    await act(async () => {});

    expect(onExportStatusChange).toHaveBeenCalledWith({
      state: "unavailable",
      format: "png",
      message: "Draw something before exporting Khanect Canvas.",
    });
    expect(exportMocks.exportToBlob).not.toHaveBeenCalled();
  });

  it("reports export errors from Excalidraw export helpers", async () => {
    const onExportStatusChange = vi.fn();
    mockApi.getSceneElements.mockReturnValue([{ id: "rect", type: "rectangle" }] as never);
    exportMocks.exportToBlob.mockRejectedValueOnce(new Error("Disk full"));

    render(<CanvasEngineHost exportRequest={{ id: 31, format: "png" }} onExportStatusChange={onExportStatusChange} />);
    await act(async () => {});

    expect(onExportStatusChange).toHaveBeenCalledWith({ state: "exporting", format: "png" });
    expect(onExportStatusChange).toHaveBeenCalledWith({ state: "error", format: "png", message: "Disk full" });
  });

  it("passes library elements into PNG export", async () => {
    mockApi.getSceneElements.mockReturnValue([{ id: "lib", type: "rectangle", customData: { khanect: { source: "library", semanticName: "api" } } }] as never);

    render(<CanvasEngineHost exportRequest={{ id: 3, format: "png" }} />);
    await act(async () => {});

    expect(exportMocks.exportToBlob).toHaveBeenCalledWith(expect.objectContaining({
      elements: [expect.objectContaining({ id: "lib", customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "library", semanticName: "api" }) }) })],
      mimeType: "image/png",
    }));
  });

  it("passes image files into PNG export", async () => {
    mockApi.getSceneElements.mockReturnValue([{ id: "img", type: "image", fileId: "file-1" }] as never);
    mockApi.getFiles.mockReturnValue({ "file-1": { id: "file-1", mimeType: "image/png", dataURL: "data:image/png;base64,abc", created: 1 } });

    render(<CanvasEngineHost exportRequest={{ id: 1, format: "png" }} />);
    await act(async () => {});

    expect(exportMocks.exportToBlob).toHaveBeenCalledWith(expect.objectContaining({
      files: expect.objectContaining({ "file-1": expect.objectContaining({ dataURL: "data:image/png;base64,abc" }) }),
      mimeType: "image/png",
    }));
  });

  it("passes image files into SVG export", async () => {
    mockApi.getSceneElements.mockReturnValue([{ id: "img", type: "image", fileId: "file-1" }] as never);
    mockApi.getFiles.mockReturnValue({ "file-1": { id: "file-1", mimeType: "image/png", dataURL: "data:image/png;base64,abc", created: 1 } });

    render(<CanvasEngineHost exportRequest={{ id: 2, format: "svg" }} />);
    await act(async () => {});

    expect(exportMocks.exportToSvg).toHaveBeenCalledWith(expect.objectContaining({
      files: expect.objectContaining({ "file-1": expect.objectContaining({ dataURL: "data:image/png;base64,abc" }) }),
    }));
  });

  it("correctly synchronizes theme parameter with next-themes", () => {
    mockTheme.theme = "dark";
    const { rerender } = render(<CanvasEngineHost />);
    expect(latestProps?.theme).toBe("dark");

    mockTheme.theme = "light";
    rerender(<CanvasEngineHost />);
    expect(latestProps?.theme).toBe("light");
  });

  it("automatically prunes orphaned files from scene JSON payload", () => {
    const onSceneChange = vi.fn();
    render(<CanvasEngineHost onSceneChange={onSceneChange} />);

    const elements = [{ id: "img1", type: "image", fileId: "file-1" }];
    const files = {
      "file-1": { id: "file-1", mimeType: "image/png", dataURL: "data:..." },
      "file-2": { id: "file-2", mimeType: "image/jpeg", dataURL: "data:..." },
    };

    act(() => {
      latestProps?.onChange?.(elements, {}, files);
    });

    expect(onSceneChange).toHaveBeenCalledWith(expect.objectContaining({
      files: {
        "file-1": expect.objectContaining({ id: "file-1" }),
      },
    }));
  });
});
