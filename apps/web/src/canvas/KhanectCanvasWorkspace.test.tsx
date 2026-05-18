import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KhanectCanvasWorkspace } from "./KhanectCanvasWorkspace";
import type { CanvasScene } from "../api";
import type { CanvasEngineHostProps, CanvasPersistenceState } from "./canvasTypes";

const now = "2026-05-18T00:00:00.000Z";

const mockHost = vi.hoisted(() => ({
  latestProps: null as CanvasEngineHostProps | null,
}));

const mockPersistence = vi.hoisted(() => ({
  state: {
    scene: null,
    saveState: "idle",
    error: "",
    conflictScene: null,
    scheduleSave: vi.fn(),
  } as CanvasPersistenceState,
}));

vi.mock("./CanvasEngineHost", () => ({
  CanvasEngineHost: (props: CanvasEngineHostProps) => {
    mockHost.latestProps = props;
    return <button type="button" data-testid="canvas-engine-host" onClick={() => props.onSceneChange?.({ elements: [{ id: "rect-1" }] })}>Mock canvas engine</button>;
  },
}));

vi.mock("./useCanvasScenePersistence", () => ({
  useCanvasScenePersistence: () => mockPersistence.state,
}));

function scene(overrides: Partial<CanvasScene> = {}): CanvasScene {
  return {
    id: "scene-1",
    workspace: "workspace-1",
    meeting: "meeting-1",
    artifact: null,
    source_type: "manual",
    source_text: "",
    scene_json: { elements: [{ id: "saved-rect" }], appState: { zoom: 1 }, files: {} },
    version: 4,
    status: "ready",
    last_error: "",
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function setPersistence(state: Partial<CanvasPersistenceState>) {
  mockPersistence.state = {
    scene: null,
    saveState: "idle",
    error: "",
    conflictScene: null,
    scheduleSave: vi.fn(),
    ...state,
  };
}

describe("KhanectCanvasWorkspace", () => {
  beforeEach(() => {
    mockHost.latestProps = null;
    setPersistence({});
  });

  it("renders Khanect Canvas blank workspace shell", () => {
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByRole("main", { name: "Khanect Canvas workspace" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Khanect Canvas" })).toBeInTheDocument();
    expect(screen.getByText("Blank canvas")).toBeInTheDocument();
    expect(screen.getByText(/Start drawing with shape, connector, text, freehand, or eraser tools/)).toBeInTheDocument();
    expect(screen.getAllByText("Local only").length).toBeGreaterThan(0);
    expect(screen.getByTestId("canvas-engine-host")).toBeInTheDocument();
  });

  it("renders bound toolbar controls for required Phase 24 drawing tools", () => {
    render(<KhanectCanvasWorkspace />);

    const drawingToolbar = screen.getByRole("toolbar", { name: "Khanect Canvas drawing tools" });
    expect(screen.getByLabelText("Canvas toolbar")).toHaveTextContent("Core tools");
    expect(drawingToolbar).toHaveTextContent("Select");
    expect(drawingToolbar).toHaveTextContent("Rect");
    expect(drawingToolbar).toHaveTextContent("Diamond");
    expect(drawingToolbar).toHaveTextContent("Ellipse");
    expect(drawingToolbar).toHaveTextContent("Line");
    expect(drawingToolbar).toHaveTextContent("Arrow");
    expect(drawingToolbar).toHaveTextContent("Text");
    expect(drawingToolbar).toHaveTextContent("Draw");
    expect(drawingToolbar).toHaveTextContent("Eraser");
    expect(drawingToolbar).toHaveTextContent("Hand");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas edit actions" })).toHaveTextContent("Delete");
  });

  it("renders collapsible inspector persistence state", () => {
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByLabelText("Canvas inspector placeholder")).toHaveTextContent("Source and status");
    expect(screen.getByLabelText("Scene inspector section")).toHaveTextContent("No saved scene loaded");
    expect(screen.getByLabelText("Source inspector section")).toHaveTextContent("No meeting selected");
    expect(screen.getByLabelText("Export inspector section")).toHaveTextContent("PNG, SVG, PPTX, and docs export");
    expect(screen.getByLabelText("Status inspector section")).toHaveTextContent("Standalone canvas");
    expect(screen.getByRole("button", { name: "Collapse" })).toBeInTheDocument();
  });

  it("renders meeting-aware source context", () => {
    setPersistence({ scene: scene(), saveState: "saved" });

    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);

    expect(screen.getByText("Meeting canvas")).toBeInTheDocument();
    expect(screen.getByText("Opened from Beta Readiness")).toBeInTheDocument();
    expect(screen.getAllByText("Scene saved").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Scene inspector section")).toHaveTextContent("Saved scene v4");
    expect(screen.getByLabelText("Source inspector section")).toHaveTextContent("Beta Readiness");
    expect(screen.getByLabelText("Status inspector section")).toHaveTextContent("Meeting active");
  });

  it("passes loaded scene into engine host and schedules debounced saves", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    const savedScene = scene();
    setPersistence({ scene: savedScene, saveState: "saved", scheduleSave });

    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);

    expect(mockHost.latestProps?.initialScene).toEqual(savedScene.scene_json);
    await user.click(screen.getByTestId("canvas-engine-host"));
    expect(scheduleSave).toHaveBeenCalledWith({ elements: [{ id: "rect-1" }] });
  });

  it("shows loading, failed, and conflict save states honestly", () => {
    setPersistence({ saveState: "loading" });
    const { rerender } = render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness" }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading saved canvas scene");

    setPersistence({ saveState: "failed", error: "network down" });
    rerender(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness" }} />);
    expect(screen.getAllByText("Save failed").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/network down/).length).toBeGreaterThan(0);

    setPersistence({ saveState: "conflict", error: "version stale", conflictScene: scene({ version: 7 }) });
    rerender(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness" }} />);
    expect(screen.getAllByText("Save conflict").length).toBeGreaterThan(0);
    expect(screen.getByText(/Server has canvas scene version 7/)).toBeInTheDocument();
  });

  it("renders honest desktop-first warning for smaller screens", () => {
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByLabelText("Desktop-first canvas notice")).toHaveTextContent("Desktop canvas first");
    expect(screen.getByLabelText("Desktop-first canvas notice")).toHaveTextContent(/Mobile and tablet screens open for review/);
  });

  it("calls shell navigation handlers", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    const onOpenMeetings = vi.fn();

    render(<KhanectCanvasWorkspace onBack={onBack} onOpenMeetings={onOpenMeetings} />);

    await user.click(screen.getByRole("button", { name: /Command/ }));
    await user.click(screen.getByRole("button", { name: "Open Meetings" }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onOpenMeetings).toHaveBeenCalledTimes(1);
  });
});
