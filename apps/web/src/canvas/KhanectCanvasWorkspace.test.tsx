import { act, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KhanectCanvasWorkspace } from "./KhanectCanvasWorkspace";
import type { CanvasScene, CanvasSceneJson } from "../api";
import type { CanvasEngineHostProps, CanvasPersistenceState } from "./canvasTypes";

const now = "2026-05-18T00:00:00.000Z";

const mockHost = vi.hoisted(() => {
  const state = {
    latestProps: null as CanvasEngineHostProps | null,
  };
  const CanvasEngineHost = (props: CanvasEngineHostProps) => {
    state.latestProps = props;
    return (
      <button
        type="button"
        data-testid="canvas-engine-host"
        onClick={() => props.onSceneChange?.({ elements: [{ id: "rect-1" }], appState: { tool: props.activeTool }, files: {} })}
      >
        Mock canvas engine
      </button>
    );
  };
  return {
    get latestProps() { return state.latestProps; },
    set latestProps(val) { state.latestProps = val; },
    CanvasEngineHost,
  };
});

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
  CanvasEngineHost: mockHost.CanvasEngineHost,
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    lazy: () => mockHost.CanvasEngineHost,
  };
});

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

async function openCanvasPanel(user: ReturnType<typeof userEvent.setup>, name: string) {
  if (!screen.queryByRole("button", { name })) {
    await user.click(screen.getByRole("button", { name: "Board menu" }));
  }
  await user.click(screen.getByRole("button", { name }));
}

describe("KhanectCanvasWorkspace", () => {
  beforeEach(() => {
    mockHost.latestProps = null;
    window.sessionStorage.clear();
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
    setPersistence({});
  });

  it("renders Khanect Canvas blank workspace shell", () => {
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByRole("main", { name: "Khanect Canvas workspace" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Khanect Canvas" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Board menu" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Canvas board menu")).not.toBeInTheDocument();
    expect(screen.queryByText("Blank canvas")).not.toBeInTheDocument();
    expect(screen.queryByText(/Start drawing with shape, connector, text, freehand, or eraser tools/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Canvas inspector placeholder")).toHaveTextContent("Inspector");
    expect(screen.getByLabelText("Canvas minimap overview")).toHaveTextContent("0 objects");
    expect(screen.getAllByText("Local only").length).toBeGreaterThan(0);
    expect(screen.getByTestId("canvas-engine-host")).toBeInTheDocument();
  });

  it("opens one board menu on demand before showing panels", async () => {
    const user = userEvent.setup();
    render(<KhanectCanvasWorkspace />);

    expect(screen.queryByLabelText("Canvas board menu")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Board menu" }));

    expect(screen.getByLabelText("Canvas board menu")).toHaveTextContent("Create, import, export");
    expect(screen.getByLabelText("Canvas template catalog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close board menu" })).toBeInTheDocument();
  });

  it("exposes accessible board menu sections and closes without leaving stale state", async () => {
    const user = userEvent.setup();
    render(<KhanectCanvasWorkspace />);

    const boardMenuButton = screen.getByRole("button", { name: "Board menu" });
    expect(boardMenuButton).toHaveAttribute("aria-expanded", "false");
    expect(boardMenuButton).toHaveAttribute("aria-controls", "canvas-board-menu");

    await user.click(boardMenuButton);

    expect(boardMenuButton).toHaveAttribute("aria-expanded", "true");
    const sections = screen.getByLabelText("Canvas board menu sections");
    for (const name of ["Start", "Frames", "Templates", "Library", "Review", "Layout", "Mermaid", "AI JSON"]) {
      expect(sections).toContainElement(screen.getByRole("button", { name }));
    }

    await user.click(screen.getByRole("button", { name: "Close board menu" }));

    expect(screen.queryByLabelText("Canvas board menu")).not.toBeInTheDocument();
    expect(boardMenuButton).toHaveAttribute("aria-expanded", "false");
  });

  it("shows default starter shell controls from the board menu without replacing canvas content", async () => {
    const user = userEvent.setup();
    render(<KhanectCanvasWorkspace />);

    await user.click(screen.getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("button", { name: "Start" }));

    expect(screen.getByText("Blank canvas")).toBeInTheDocument();
    expect(screen.getByText("Tool: select")).toBeInTheDocument();
    expect(screen.getByText(/Start drawing with shape, connector, text, freehand, or eraser tools/)).toBeInTheDocument();
    expect(screen.getByText(/Edits save to a versioned meeting scene/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload image" })).toBeDisabled();
    expect(screen.getAllByText("Paste or drop images here. URLs unsupported.").length).toBeGreaterThan(0);
    expect(screen.getAllByText("PNG/SVG export smoke ready").length).toBeGreaterThan(0);
    expect(mockHost.latestProps?.command).toBeNull();
  });

  it("renders searchable technical library and inserts editable library symbols", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({ saveState: "idle", scheduleSave });
    render(<KhanectCanvasWorkspace />);
    await openCanvasPanel(user, "Library");

    expect(screen.getByLabelText("Khanect technical library")).toHaveTextContent("Users");
    expect(screen.getByLabelText("Khanect technical library")).toHaveTextContent("API");
    expect(screen.getByLabelText("Khanect technical library")).toHaveTextContent("Database");
    await user.type(screen.getByLabelText("Search Khanect technical library"), "queue");
    expect(screen.getByLabelText("Khanect library results")).toHaveTextContent("Queue");
    expect(screen.queryByRole("button", { name: /Database/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Queue/ }));

    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({
      type: "replace-scene",
      scene: expect.objectContaining({
        elements: expect.arrayContaining([expect.objectContaining({ customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "library", semanticName: "queue" }) }) })]),
      }),
    }));
    expect(scheduleSave).toHaveBeenCalledWith(expect.objectContaining({ elements: expect.any(Array) }));
    expect(screen.getByRole("status")).toHaveTextContent("Inserted Queue library icon.");
  });

  it("renders required templates and inserts editable connected diagrams", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({ saveState: "idle", scheduleSave });
    render(<KhanectCanvasWorkspace />);
    await openCanvasPanel(user, "Templates");

    expect(screen.getByLabelText("Canvas template catalog")).toHaveTextContent("Architecture");
    expect(screen.getByLabelText("Canvas template catalog")).toHaveTextContent("Flowchart");
    expect(screen.getByLabelText("Canvas template catalog")).toHaveTextContent("Swimlane");
    expect(screen.getByLabelText("Canvas template catalog")).toHaveTextContent("Roadmap");
    expect(screen.getByLabelText("Canvas template catalog")).toHaveTextContent("Decision tree");
    expect(screen.getByLabelText("Canvas template catalog")).toHaveTextContent("Action board");

    await user.click(screen.getByRole("button", { name: /Flowchart/ }));

    expect(scheduleSave).toHaveBeenCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "template", templateId: "flowchart" }) }) }),
        expect.objectContaining({ type: "arrow", startBinding: expect.objectContaining({ elementId: expect.any(String) }), endBinding: expect.objectContaining({ elementId: expect.any(String) }) }),
      ]),
    }));
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "replace-scene" }));
    expect(screen.getByText("Inserted Flowchart template.")).toBeInTheDocument();
  });

  it("creates named frames, persists metadata, and exports slides honestly", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({
      scene: scene({
        scene_json: {
          elements: [{ id: "note-1", type: "text", x: 180, y: 180, width: 220, height: 40, text: "Decision: launch beta" }],
          appState: {},
          files: {},
        } as CanvasSceneJson,
      }),
      saveState: "saved",
      scheduleSave,
    });
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness" }} />);
    await openCanvasPanel(user, "Frames");

    await user.clear(screen.getByLabelText("Named frame title"));
    await user.type(screen.getByLabelText("Named frame title"), "Launch review");
    await user.click(screen.getByRole("button", { name: "Add named frame" }));

    expect(scheduleSave).toHaveBeenCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ type: "frame", customData: expect.objectContaining({ khanect: expect.objectContaining({ frame: expect.objectContaining({ name: "Launch review" }) }) }) }),
        expect.objectContaining({ type: "text", text: "Launch review" }),
      ]),
      khanect: expect.objectContaining({ exports: expect.objectContaining({ frames: expect.any(Array) }) }),
    }));
    expect(screen.getByText("Added named frame “Launch review”.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Export slides" }));

    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(screen.getAllByText(/Slides export started for 1 frame/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/PPTX binary is not available/).length).toBeGreaterThan(0);
  });

  it("exports technical Markdown with sync warnings", async () => {
    const user = userEvent.setup();
    setPersistence({
      scene: scene({
        source_type: "mermaid",
        source_text: "flowchart TD\nA-->B",
        scene_json: {
          elements: [{ id: "decision", type: "text", text: "Decision: launch beta", customData: { khanect: { review: { stickyCategory: "decision" }, evidenceRefs: [{ type: "decision", id: "dec-1", label: "Launch" }] } } }],
          appState: {},
          files: {},
          khanect: { mermaid: { source: "flowchart TD\nA-->B" } },
        } as CanvasSceneJson,
      }),
      saveState: "saved",
    });
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness" }} />);
    await openCanvasPanel(user, "Mermaid");
    await openCanvasPanel(user, "Frames");

    expect(screen.queryByText(/Source sync warning: rendering Mermaid into canvas is supported/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Export Markdown" }));

    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(screen.getAllByText("Technical Markdown export started. Source sync warnings included where needed.").length).toBeGreaterThan(0);
  });

  it("shows honest slides export unavailable state when no frames exist", async () => {
    const user = userEvent.setup();
    setPersistence({ scene: scene(), saveState: "saved" });
    render(<KhanectCanvasWorkspace />);
    await openCanvasPanel(user, "Frames");

    await user.click(screen.getByRole("button", { name: "Export slides" }));

    expect(screen.getAllByText("Create at least one named frame before exporting slides.").length).toBeGreaterThan(0);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("shows honest library empty and loading states", async () => {
    const user = userEvent.setup();
    setPersistence({ saveState: "loading" });
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness" }} />);
    await openCanvasPanel(user, "Library");

    await user.type(screen.getByLabelText("Search Khanect technical library"), "missing-symbol");

    expect(screen.getByText("Library insert waits for saved scene load.")).toBeInTheDocument();
    expect(screen.getByText(/No library symbols match/)).toBeInTheDocument();
  });

  it("renders bound toolbar controls for required Phase 24 drawing tools", () => {
    render(<KhanectCanvasWorkspace />);

    const drawingToolbar = screen.getByRole("toolbar", { name: "Khanect Canvas drawing tools" });
    expect(screen.getByLabelText("Canvas toolbar")).toHaveTextContent("Draw");
    expect(drawingToolbar).toHaveTextContent("V");
    expect(screen.getByRole("button", { name: "Use Select tool (V)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Use Rect tool (2)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Diamond tool (3)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Ellipse tool (4)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Line tool (6)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Arrow tool (7)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Text tool (8)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Draw tool (P)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Eraser tool (E)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Hand tool (H)" })).toBeInTheDocument();
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas quick create actions" })).toHaveTextContent("Sticky");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas quick create actions" })).toHaveTextContent("Section");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas quick create actions" })).toHaveTextContent("Frame");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas edit actions" })).toHaveTextContent("Delete");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas secondary actions" })).toHaveTextContent("More");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas secondary actions" })).toHaveTextContent("PNG");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas secondary actions" })).toHaveTextContent("SVG");
  });

  it("renders collapsible inspector persistence state", async () => {
    const user = userEvent.setup();
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByLabelText("Canvas inspector placeholder")).toHaveTextContent("Inspector");
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByLabelText("Canvas inspector placeholder")).toHaveTextContent("Board context");
    expect(screen.getByLabelText("Scene inspector section")).toHaveTextContent("No saved scene loaded");
    expect(screen.getByLabelText("Source inspector section")).toHaveTextContent("No meeting selected");
    expect(screen.getByLabelText("Export inspector section")).toHaveTextContent("PNG, SVG, PPTX, and docs export");
    expect(screen.getByLabelText("Status inspector section")).toHaveTextContent("Standalone canvas");
    expect(screen.getByRole("button", { name: "Collapse" })).toBeInTheDocument();
    expect(screen.getByLabelText("No selection inspector state")).toHaveTextContent("Nothing selected");
  });

  it("renders meeting-aware source context", async () => {
    const user = userEvent.setup();
    setPersistence({ scene: scene(), saveState: "saved" });

    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);

    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByText("Meeting canvas")).toBeInTheDocument();
    expect(screen.getByText("Opened from Beta Readiness")).toBeInTheDocument();
    expect(screen.getAllByText("Scene saved").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Scene inspector section")).toHaveTextContent("Saved scene v4");
    expect(screen.getByLabelText("Source inspector section")).toHaveTextContent("Beta Readiness");
    expect(screen.getByLabelText("Status inspector section")).toHaveTextContent("Meeting active");
  });

  it("shows selected object evidence and opens transcript source", async () => {
    const user = userEvent.setup();
    const onOpenMeetings = vi.fn();
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} onOpenMeetings={onOpenMeetings} />);

    act(() => {
      mockHost.latestProps?.onSelectionChange?.([
        {
          id: "shape-1",
          type: "rectangle",
          customData: {
            khanect: {
              source: "canvas_artifact",
              evidenceRefs: [
                { type: "transcript_segment", id: "segment-1", meetingId: "meeting-1", label: "Priya", snippet: "Main blocker is onboarding.", status: "linked" },
              ],
            },
          },
        },
      ]);
    });

    expect(screen.getByLabelText("Selected evidence inspector section")).toHaveTextContent("1 selected object");
    expect(screen.getByLabelText("Selected evidence inspector section")).toHaveTextContent("Main blocker is onboarding.");

    await user.click(screen.getByRole("button", { name: "Open transcript source" }));

    expect(onOpenMeetings).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem("khanect.transcriptEvidenceTarget")).toContain("segment-1");
  });

  it("warns when generated selected objects lack linked evidence", () => {
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);

    act(() => {
      mockHost.latestProps?.onSelectionChange?.([
        { id: "shape-1", type: "rectangle", customData: { khanect: { source: "canvas_artifact" } } },
      ]);
    });

    expect(screen.getByText("Generated object has no linked evidence.")).toBeInTheDocument();
  });

  it("wires selected-object review controls to scene metadata", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({
      scene: scene({
        scene_json: {
          elements: [{ id: "shape-1", type: "rectangle", customData: { khanect: { source: "ai_scene", evidenceRefs: [{ id: "seg-1" }] } } }],
          appState: {},
          files: {},
        } as CanvasSceneJson,
      }),
      saveState: "saved",
      scheduleSave,
    });
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);

    act(() => {
      mockHost.latestProps?.onSelectionChange?.([
        { id: "shape-1", type: "rectangle", customData: { khanect: { source: "ai_scene", evidenceRefs: [{ id: "seg-1" }] } } },
      ]);
    });

    await user.clear(screen.getByLabelText("Selected object comment"));
    await user.type(screen.getByLabelText("Selected object comment"), "Approve beta note");
    await user.click(screen.getByRole("button", { name: "Add comment" }));
    await user.selectOptions(screen.getByLabelText("Selected object priority"), "high");
    await user.click(screen.getByRole("button", { name: "Vote up" }));

    expect(scheduleSave).toHaveBeenLastCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({
          id: "shape-1",
          customData: expect.objectContaining({
            khanect: expect.objectContaining({
              source: "ai_scene",
              evidenceRefs: [{ id: "seg-1" }],
              review: expect.objectContaining({
                comments: expect.arrayContaining([expect.objectContaining({ text: "Approve beta note" })]),
                votes: 1,
                priority: "high",
              }),
            }),
          }),
        }),
      ]),
    }));
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "replace-scene" }));
  });

  it("regenerates selected generated object labels from linked evidence", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({
      scene: scene({
        scene_json: {
          elements: [
            { id: "shape-1", type: "rectangle", customData: { khanect: { source: "canvas_artifact" } } },
            { id: "shape-1-label", type: "text", text: "Old label", originalText: "Old label", version: 1, customData: { khanect: { source: "canvas_artifact" } } },
            { id: "manual-note", type: "text", text: "Manual note" },
          ],
          appState: {},
          files: {},
        } as CanvasSceneJson,
      }),
      saveState: "saved",
      scheduleSave,
    });
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);

    act(() => {
      mockHost.latestProps?.onSelectionChange?.([
        {
          id: "shape-1",
          type: "rectangle",
          customData: {
            khanect: {
              source: "canvas_artifact",
              evidenceRefs: [
                { type: "transcript_segment", id: "segment-1", meetingId: "meeting-1", label: "Priya", snippet: "Main blocker is onboarding.", status: "linked" },
              ],
            },
          },
        },
      ]);
    });

    await user.click(screen.getByRole("button", { name: "Regenerate from linked context" }));

    expect(screen.getByText("Regenerated 1 selected object from linked context.")).toBeInTheDocument();
    expect(scheduleSave).toHaveBeenCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ id: "shape-1-label", text: "Evidence refresh: Main blocker is onboarding.", originalText: "Evidence refresh: Main blocker is onboarding.", version: 2 }),
        expect.objectContaining({ id: "manual-note", text: "Manual note" }),
      ]),
    }));
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "replace-scene" }));
  });

  it("does not mutate scene when selected generated object has invalid linked context", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({ scene: scene(), saveState: "saved", scheduleSave });
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);

    act(() => {
      mockHost.latestProps?.onSelectionChange?.([
        { id: "shape-1", type: "rectangle", customData: { khanect: { source: "canvas_artifact", evidenceRefs: [{ type: "transcript_segment", status: "missing" }] } } },
      ]);
    });

    await user.click(screen.getByRole("button", { name: "Regenerate from linked context" }));

    expect(screen.getByText("Selected generated objects have no valid linked context to regenerate from.")).toBeInTheDocument();
    expect(scheduleSave).not.toHaveBeenCalled();
  });

  it("runs smart layout controls through replace-scene and preserves metadata", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({
      scene: scene({
        scene_json: {
          elements: [
            { id: "manual-note", type: "text", x: 900, y: 800, text: "Manual" },
            { id: "img", type: "image", x: 10, y: 20, fileId: "file-1", customData: { khanect: { source: "image_upload", fileName: "diagram.png" } } },
            { id: "shape-b", type: "rectangle", x: 420, y: 260, width: 120, height: 72, customData: { khanect: { source: "ai_scene", aiSceneId: "b", evidenceRefs: [{ type: "transcript_segment", id: "seg-1" }] } } },
            { id: "shape-a", type: "ellipse", x: 120, y: 80, width: 120, height: 72, customData: { khanect: { source: "ai_scene", aiSceneId: "a" } } },
          ],
          appState: { zoom: { value: 2 } },
          files: { "file-1": { id: "file-1" } },
          khanect: { evidence: { "seg-1": { id: "seg-1" } } },
        } as CanvasSceneJson,
      }),
      saveState: "saved",
      scheduleSave,
    });
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);
    await openCanvasPanel(user, "Layout");

    await user.click(screen.getByRole("button", { name: "Left-to-right" }));

    expect(scheduleSave).toHaveBeenCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ id: "shape-a", x: 120, y: 120 }),
        expect.objectContaining({ id: "shape-b", x: 340, y: 120, customData: expect.objectContaining({ khanect: expect.objectContaining({ evidenceRefs: [expect.objectContaining({ id: "seg-1" })] }) }) }),
        expect.objectContaining({ id: "manual-note", x: 900, y: 800 }),
        expect.objectContaining({ id: "img", x: 10, y: 20, customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "image_upload" }) }) }),
      ]),
      files: expect.objectContaining({ "file-1": expect.objectContaining({ id: "file-1" }) }),
      khanect: expect.objectContaining({ evidence: expect.any(Object), smartLayout: expect.objectContaining({ operation: "left-to-right" }) }),
    }));
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "replace-scene" }));
    expect(screen.getByText("Applied left-to-right layout to 2 generated objects.")).toBeInTheDocument();
  });

  it("shows smart layout no-op feedback without saving when generated objects are absent", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({ scene: scene(), saveState: "saved", scheduleSave });
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);
    await openCanvasPanel(user, "Layout");

    await user.click(screen.getByRole("button", { name: "Tidy" }));

    expect(scheduleSave).not.toHaveBeenCalled();
    expect(screen.getByText("No generated diagram objects found to tidy.")).toBeInTheDocument();
  });

  it("passes loaded scene into engine host and schedules debounced saves", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    const savedScene = scene();
    setPersistence({ scene: savedScene, saveState: "saved", scheduleSave });

    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);

    expect(mockHost.latestProps?.initialScene).toEqual(savedScene.scene_json);
    await user.click(screen.getByTestId("canvas-engine-host"));
    expect(scheduleSave).toHaveBeenCalledWith({ elements: [{ id: "rect-1" }], appState: { tool: "select" }, files: {} });
  });

  it("renders Mermaid source into editable objects without blocking manual coexistence", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({
      scene: scene({
        source_type: "mermaid",
        source_text: "flowchart TD\n  A[Start] --> B[Done]",
        scene_json: { elements: [{ id: "manual-note", type: "text", text: "Manual note" }], appState: {}, files: {} } as CanvasSceneJson,
      }),
      saveState: "saved",
      scheduleSave,
    });

    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);
    await openCanvasPanel(user, "Mermaid");

    expect(screen.getByLabelText("Original Mermaid source")).toHaveTextContent("flowchart TD");
    expect(mockHost.latestProps?.initialScene).toEqual(expect.objectContaining({ elements: [expect.objectContaining({ id: "manual-note" })] }));

    await user.click(screen.getByRole("button", { name: "Render supported Mermaid" }));

    expect(scheduleSave).toHaveBeenCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ id: "manual-note" }),
        expect.objectContaining({ type: "rectangle" }),
        expect.objectContaining({ type: "arrow" }),
        expect.objectContaining({ type: "text", text: "Start" }),
      ]),
    }));
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({
      type: "replace-scene",
      scene: expect.objectContaining({ elements: expect.arrayContaining([expect.objectContaining({ id: "manual-note" }), expect.objectContaining({ type: "arrow" })]) }),
    }));
    expect(screen.getByRole("status")).toHaveTextContent("Rendered 2 nodes and 1 connectors");
  });

  it("shows invalid Mermaid safe failure without saving", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({
      scene: scene({ source_type: "mermaid", source_text: "sequenceDiagram\n  Alice->>Bob: Hi" }),
      saveState: "saved",
      scheduleSave,
    });

    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);
    await openCanvasPanel(user, "Mermaid");

    await user.click(screen.getByRole("button", { name: "Render supported Mermaid" }));

    expect(scheduleSave).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("Mermaid render failed safely");
    expect(screen.getByText(/Supported now: flowchart\/graph TD/)).toBeInTheDocument();
  });

  it("shows invalid AI scene safe failure without replacing or saving", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({ scene: scene(), saveState: "saved", scheduleSave });

    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);
    await openCanvasPanel(user, "AI JSON");

    const initialCommand = mockHost.latestProps?.command;
    fireEvent.change(screen.getByLabelText("AI scene JSON input"), { target: { value: "{ bad json" } });
    await user.click(screen.getByRole("button", { name: "Render AI scene JSON" }));

    expect(scheduleSave).not.toHaveBeenCalled();
    expect(mockHost.latestProps?.command).toBe(initialCommand);
    expect(screen.getByRole("status")).toHaveTextContent("AI scene failed safely");
  });

  it("renders AI scene JSON with manual and Mermaid objects into reload-safe payload", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({
      scene: scene({
        source_type: "mermaid",
        source_text: "flowchart TD\n  A[Start] --> B[Done]",
        scene_json: {
          elements: [
            { id: "manual-note", type: "text", text: "Manual note" },
            { id: "mermaid-node", type: "rectangle", customData: { khanect: { source: "mermaid" } } },
          ],
          appState: { zoom: { value: 2 } },
          files: {},
          khanect: { mermaid: { source: "flowchart TD\n  A[Start] --> B[Done]" } },
        } as CanvasSceneJson,
      }),
      saveState: "saved",
      scheduleSave,
    });

    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);
    await openCanvasPanel(user, "AI JSON");

    fireEvent.change(screen.getByLabelText("AI scene JSON input"), { target: { value: JSON.stringify({ title: "AI plan", elements: [{ id: "owner", type: "ellipse", x: 420, y: 120, text: "Owner" }] }) } });
    await user.click(screen.getByRole("button", { name: "Render AI scene JSON" }));

    expect(scheduleSave).toHaveBeenCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ id: "manual-note" }),
        expect.objectContaining({ id: "mermaid-node" }),
        expect.objectContaining({ id: "khanect-ai-owner", customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "ai_scene" }) }) }),
      ]),
      khanect: expect.objectContaining({ mermaid: expect.any(Object), aiScene: expect.objectContaining({ title: "AI plan" }) }),
    }));
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "replace-scene" }));
    expect(screen.getByRole("status")).toHaveTextContent("Rendered 1 AI scene objects from AI plan");
  });

  it("preserves pending manual edit when AI scene renders before save completes", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({ scene: scene(), saveState: "saving", scheduleSave });

    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);
    await openCanvasPanel(user, "AI JSON");

    act(() => {
      mockHost.latestProps?.onSceneChange?.({ elements: [{ id: "pending-manual", type: "text", text: "Unsaved" }], appState: {}, files: {} });
    });
    fireEvent.change(screen.getByLabelText("AI scene JSON input"), { target: { value: JSON.stringify({ title: "AI plan", elements: [{ id: "owner", type: "ellipse", x: 420, y: 120, text: "Owner" }] }) } });
    await user.click(screen.getByRole("button", { name: "Render AI scene JSON" }));

    expect(scheduleSave).toHaveBeenLastCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ id: "pending-manual" }),
        expect.objectContaining({ id: "khanect-ai-owner" }),
      ]),
    }));
  });

  it("preserves pending Mermaid render when AI scene renders before save completes", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({
      scene: scene({ source_type: "mermaid", source_text: "flowchart TD\n  A[Start] --> B[Done]" }),
      saveState: "saving",
      scheduleSave,
    });

    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);
    await openCanvasPanel(user, "Mermaid");

    await user.click(screen.getByRole("button", { name: "Render supported Mermaid" }));
    await openCanvasPanel(user, "AI JSON");
    fireEvent.change(screen.getByLabelText("AI scene JSON input"), { target: { value: JSON.stringify({ title: "AI plan", elements: [{ id: "owner", type: "ellipse", x: 420, y: 120, text: "Owner" }] }) } });
    await user.click(screen.getByRole("button", { name: "Render AI scene JSON" }));

    expect(scheduleSave).toHaveBeenLastCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ type: "arrow" }),
        expect.objectContaining({ id: "khanect-ai-owner" }),
      ]),
      khanect: expect.objectContaining({ mermaid: expect.any(Object), aiScene: expect.any(Object) }),
    }));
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

  it("sends tool, delete, clear confirmation, and export requests to engine host", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<KhanectCanvasWorkspace />);

    await user.click(screen.getByRole("button", { name: /Diamond/ }));
    expect(mockHost.latestProps?.activeTool).toBe("diamond");

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(mockHost.latestProps?.command?.type).toBe("delete-selected");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining("Clear this Khanect Canvas"));
    expect(mockHost.latestProps?.command?.type).toBe("clear");

    await user.click(screen.getByRole("button", { name: "PNG" }));
    expect(mockHost.latestProps?.exportRequest?.format).toBe("png");
    await user.click(screen.getByRole("button", { name: "SVG" }));
    expect(mockHost.latestProps?.exportRequest?.format).toBe("svg");

    await user.click(screen.getByRole("button", { name: "Add sticky note" }));
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "replace-scene" }));
    await user.click(screen.getByRole("button", { name: "Add section" }));
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "replace-scene" }));
    await user.click(screen.getByRole("button", { name: "Add frame" }));
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "replace-scene" }));

    act(() => {
      mockHost.latestProps?.onExportStatusChange?.({ state: "unavailable", format: "png", message: "Draw something before exporting Khanect Canvas." });
    });
    expect(screen.getAllByText("Draw something before exporting Khanect Canvas.").length).toBeGreaterThan(0);

    confirmSpy.mockRestore();
  });

  it("persists toolbar quick-create Sticky, Section, and Frame payloads", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({
      scene: scene({
        scene_json: {
          elements: [{ id: "manual-note", type: "text", text: "Manual survives" }],
          appState: { zoom: { value: 1 } },
          files: {},
        } as CanvasSceneJson,
      }),
      saveState: "saved",
      scheduleSave,
    });
    render(<KhanectCanvasWorkspace />);

    await user.click(screen.getByRole("button", { name: "Add sticky note" }));
    expect(scheduleSave).toHaveBeenLastCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ id: "manual-note", text: "Manual survives" }),
        expect.objectContaining({ customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "review_widget", review: expect.objectContaining({ kind: "sticky", stickyCategory: "theme" }) }) }) }),
        expect.objectContaining({ text: "Follow up with owner on open question" }),
      ]),
    }));
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "replace-scene" }));

    await user.click(screen.getByRole("button", { name: "Add section" }));
    expect(scheduleSave).toHaveBeenLastCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ id: "manual-note", text: "Manual survives" }),
        expect.objectContaining({ customData: expect.objectContaining({ khanect: expect.objectContaining({ source: "review_widget", review: expect.objectContaining({ kind: "section", sectionType: "decisions" }) }) }) }),
      ]),
      khanect: expect.objectContaining({ reviewWidgets: expect.objectContaining({ sectionWidgets: expect.objectContaining({ decisions: expect.any(String) }) }) }),
    }));

    await user.click(screen.getByRole("button", { name: "Add frame" }));
    expect(scheduleSave).toHaveBeenLastCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ id: "manual-note", text: "Manual survives" }),
        expect.objectContaining({ type: "frame", customData: expect.objectContaining({ khanect: expect.objectContaining({ frame: expect.objectContaining({ name: "Beta readiness frame" }) }) }) }),
        expect.objectContaining({ type: "text", text: "Beta readiness frame" }),
      ]),
      khanect: expect.objectContaining({ exports: expect.objectContaining({ frames: expect.any(Array) }) }),
    }));
    expect(scheduleSave).toHaveBeenCalledTimes(3);
  });

  it("persists review panel sticky text and section widget insertions", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({ saveState: "saved", scheduleSave });
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);
    await openCanvasPanel(user, "Review");

    const reviewPanel = screen.getByLabelText("Review widgets panel");
    await user.clear(within(reviewPanel).getByLabelText("Sticky note text"));
    await user.type(within(reviewPanel).getByLabelText("Sticky note text"), "Decision: approve beta rollout");
    await user.click(within(reviewPanel).getByRole("button", { name: "Add sticky note" }));

    expect(scheduleSave).toHaveBeenLastCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ text: "Decision: approve beta rollout" }),
        expect.objectContaining({ customData: expect.objectContaining({ khanect: expect.objectContaining({ review: expect.objectContaining({ kind: "sticky", priority: "medium" }) }) }) }),
      ]),
    }));
    expect(screen.getByRole("status")).toHaveTextContent("Added sticky note.");

    await user.click(within(reviewPanel).getByRole("button", { name: "Risks" }));

    expect(scheduleSave).toHaveBeenLastCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([
        expect.objectContaining({ text: "Decision: approve beta rollout" }),
        expect.objectContaining({ customData: expect.objectContaining({ khanect: expect.objectContaining({ review: expect.objectContaining({ kind: "section", sectionType: "risks" }) }) }) }),
        expect.objectContaining({ text: "Risks\n\nAdd notes here" }),
      ]),
      khanect: expect.objectContaining({ reviewWidgets: expect.objectContaining({ sectionWidgets: expect.objectContaining({ risks: expect.any(String) }) }) }),
    }));
    expect(screen.getByRole("status")).toHaveTextContent("Added Risks section widget.");
    expect(scheduleSave).toHaveBeenCalledTimes(2);
  });

  it("keeps review insertions disabled while meeting scene is loading", async () => {
    const user = userEvent.setup();
    const scheduleSave = vi.fn();
    setPersistence({ saveState: "loading", scheduleSave });
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);
    await openCanvasPanel(user, "Review");

    const reviewPanel = screen.getByLabelText("Review widgets panel");
    expect(screen.getByText("Loading saved canvas scene…")).toBeInTheDocument();
    expect(within(reviewPanel).getByRole("button", { name: "Add sticky note" })).toBeDisabled();
    expect(within(reviewPanel).getByRole("button", { name: "Cluster stickies" })).toBeDisabled();
    expect(within(reviewPanel).getByRole("button", { name: "Decisions" })).toBeDisabled();

    await user.click(within(reviewPanel).getByRole("button", { name: "Add sticky note" }));

    expect(scheduleSave).not.toHaveBeenCalled();
  });

  it("does not clear canvas when confirmation is cancelled", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

    render(<KhanectCanvasWorkspace />);

    await user.click(screen.getByRole("button", { name: "Clear" }));

    expect(confirmSpy).toHaveBeenCalled();
    expect(mockHost.latestProps?.command?.type).not.toBe("clear");

    confirmSpy.mockRestore();
  });

  it("offers upload, paste, and drop image ingestion paths", async () => {
    const user = userEvent.setup();
    render(<KhanectCanvasWorkspace />);

    const image = new File(["png"], "diagram.png", { type: "image/png" });
    await user.upload(screen.getByLabelText("Upload image to canvas"), image);

    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "add-image-file", file: image }));
    expect(screen.getByRole("status")).toHaveTextContent("Adding diagram.png from upload");

    fireEvent.paste(screen.getByLabelText("Blank Khanect Canvas surface"), {
      clipboardData: { files: [image] },
    });
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "add-image-file", file: image }));
    expect(screen.getByRole("status")).toHaveTextContent("Adding diagram.png from paste");

    fireEvent.drop(screen.getByLabelText("Blank Khanect Canvas surface"), {
      dataTransfer: { files: [image] },
    });
    expect(mockHost.latestProps?.command).toEqual(expect.objectContaining({ type: "add-image-file", file: image }));
    expect(screen.getByRole("status")).toHaveTextContent("Adding diagram.png from drop");
  });

  it("reports unsupported paste/drop cases without scene mutation", () => {
    render(<KhanectCanvasWorkspace />);
    const initialCommand = mockHost.latestProps?.command;

    fireEvent.paste(screen.getByLabelText("Blank Khanect Canvas surface"), {
      clipboardData: { files: [] },
    });
    fireEvent.drop(screen.getByLabelText("Blank Khanect Canvas surface"), {
      dataTransfer: { files: [new File(["text"], "notes.txt", { type: "text/plain" })] },
    });

    expect(mockHost.latestProps?.command).toBe(initialCommand);
    expect(screen.getByRole("status")).toHaveTextContent("No supported image file found. Use PNG, JPEG, WebP, GIF, or SVG.");
    expect(screen.getByText(/Paste or drop images here. URLs unsupported./)).toBeInTheDocument();
  });

  it("intercepts unsupported file drops before browser or engine defaults", () => {
    render(<KhanectCanvasWorkspace />);
    const dropEvent = createEvent.drop(screen.getByLabelText("Blank Khanect Canvas surface"), {
      dataTransfer: { files: [new File(["text"], "notes.txt", { type: "text/plain" })] },
    });
    const preventDefault = vi.spyOn(dropEvent, "preventDefault");
    const stopPropagation = vi.spyOn(dropEvent, "stopPropagation");

    fireEvent(screen.getByLabelText("Blank Khanect Canvas surface"), dropEvent);

    expect(preventDefault).toHaveBeenCalled();
    expect(stopPropagation).toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("No supported image file found. Use PNG, JPEG, WebP, GIF, or SVG.");
  });

  it("renders Khanect shortcut help for manual editing", () => {
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByText(/Ctrl\/⌘\+Z/)).toBeInTheDocument();
    expect(screen.getByText(/Ctrl\/⌘\+Shift\+Z/)).toBeInTheDocument();
    expect(screen.getAllByText(/Delete/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Space\/Hand/)).toBeInTheDocument();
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
