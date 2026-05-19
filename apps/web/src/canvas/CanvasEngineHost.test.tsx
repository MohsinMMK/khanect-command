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
}));

const exportMocks = vi.hoisted(() => ({
  exportToBlob: vi.fn(async () => new Blob(["png"], { type: "image/png" })),
  exportToSvg: vi.fn(async () => document.createElementNS("http://www.w3.org/2000/svg", "svg")),
}));

let latestProps: { initialData?: unknown } | null = null;

vi.mock("@excalidraw/excalidraw", () => ({
  CaptureUpdateAction: { IMMEDIATELY: "IMMEDIATELY" },
  exportToBlob: exportMocks.exportToBlob,
  exportToSvg: exportMocks.exportToSvg,
  Excalidraw: (props: { excalidrawAPI: (api: typeof mockApi) => void; onChange?: (elements: unknown, appState: unknown, files: unknown) => void; initialData?: unknown }) => {
    latestProps = props;
    props.excalidrawAPI(mockApi);
    return <div data-testid="excalidraw" />;
  },
}));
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
});
