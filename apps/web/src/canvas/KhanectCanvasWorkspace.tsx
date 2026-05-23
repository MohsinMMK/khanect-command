import { type ChangeEvent, type ClipboardEvent, type DragEvent, useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDownDoubleIcon, ArrowLeft02Icon, ArrowRightDoubleIcon, Add02Icon, AiBrain01Icon, AiBrain03Icon, AlertDiamondIcon, Archive01Icon, Calendar01Icon, CheckmarkCircle01Icon, CloudIcon, CodeIcon, Comment01Icon, CommandIcon, Cursor02Icon, Database02Icon, Delete02Icon, DiamondIcon, File02Icon, Folder01Icon, FramerIcon, GitBranchIcon, HelpCircleIcon, Image01Icon, LayersIcon, LayoutGridIcon, Loading03Icon, MagicWandIcon, Menu01Icon, MonitorDotIcon, MultiplicationSignIcon, NoteAddIcon, PaintBoardIcon, PencilEdit01Icon, PlayIcon, Presentation01Icon, QueueIcon, RedoIcon, RefreshIcon, Route02Icon, Search02Icon, ServerStack01Icon, Settings01Icon, ShapesIcon, SquareIcon, CircleIcon, StickyNoteIcon, TagIcon, Task01Icon, UndoIcon, UserGroupIcon, WorkflowSquare03Icon, Cursor01Icon, MinusSignIcon, ArrowRight02Icon, TextIcon, EraserIcon } from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const LazyCanvasEngineHost = lazy(() =>
  import("./CanvasEngineHost").then((module) => ({ default: module.CanvasEngineHost }))
);

import { CanvasInspector } from "./CanvasInspector";
import { CanvasMobileNotice } from "./CanvasMobileNotice";
import { convertAiSceneToCanvasScene, mergeAiSceneIntoCanvas } from "./aiSceneToCanvas";
import { buildLibraryScene, filterCanvasLibraryItems } from "./libraryCatalog";
import type { CanvasLibraryItem } from "./libraryCatalog";
import { deriveMermaidSourceState } from "./mermaidSource";
import { CANVAS_TEMPLATES, buildTemplateScene, TEMPLATE_ICONS } from "./canvasTemplates";
import type { CanvasTemplateId } from "./canvasTemplates";
import { autoLayoutCanvasScene, tidyCanvasScene } from "./smartLayout";
import { addReviewAnnotationToScene, addReviewCommentToScene, buildSectionWidgetScene, buildStickyNoteScene, clusterStickyNotes, SECTION_WIDGETS, setReviewVotePriority } from "./reviewWidgets";
import type { CanvasReviewPriority, SectionWidgetType } from "./reviewWidgets";
import { convertMermaidToCanvasScene, mergeMermaidSceneIntoCanvas } from "./mermaidToCanvas";
import { buildNamedFrameScene, buildSlidesMarkdown, buildTechnicalMarkdown, triggerTextDownload, listCanvasFrames } from "./canvasExports";
import { useCanvasScenePersistence } from "./useCanvasScenePersistence";
import { connectMeetingSocket } from "../meetingSocket";
import type { CanvasSceneJson } from "../api";
import type { CanvasEngineCommand, CanvasEngineCommandRequest, CanvasEngineStatus, CanvasEvidenceRef, CanvasExportFormat, CanvasExportStatus, CanvasMeetingContext, CanvasNavigationCommand, CanvasSaveState, CanvasSelectedElement, CanvasToolId, CanvasVisualExportFormat } from "./canvasTypes";

interface KhanectCanvasWorkspaceProps {
  meeting?: CanvasMeetingContext;
  onBack?: () => void;
  onOpenMeetings?: () => void;
}

type CanvasPanelId = "starter" | "frames" | "layout" | "library" | "review" | "templates" | "mermaid" | "ai" | "inspector";

function statusLabel(status: CanvasEngineStatus) {
  if (status === "ready") return "Canvas ready";
  if (status === "error") return "Canvas unavailable";
  return "Loading engine";
}

function saveLabel(state: CanvasSaveState) {
  if (state === "loading") return "Loading saved scene";
  if (state === "saving") return "Saving scene";
  if (state === "saved") return "Scene saved";
  if (state === "failed") return "Save failed";
  if (state === "conflict") return "Save conflict";
  return "Local only";
}

function exportLabel(status: CanvasExportStatus) {
  if (status.state === "exporting") return `Exporting ${status.format.toUpperCase()}`;
  if (status.state === "success") return status.message;
  if (status.state === "unavailable") return status.message;
  if (status.state === "error") return status.message;
  return "PNG/SVG export smoke ready";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function evidenceRefsForSelectedElement(element: CanvasSelectedElement): CanvasEvidenceRef[] {
  const khanect = isRecord(element.customData?.khanect) ? element.customData.khanect : null;
  const refs = khanect && Array.isArray(khanect.evidenceRefs) ? khanect.evidenceRefs : [];
  return refs.filter(isRecord).map((ref) => ({
    type: typeof ref.type === "string" ? ref.type : "unknown",
    id: typeof ref.id === "string" ? ref.id : undefined,
    meetingId: typeof ref.meetingId === "string" ? ref.meetingId : undefined,
    label: typeof ref.label === "string" ? ref.label : undefined,
    snippet: typeof ref.snippet === "string" ? ref.snippet : undefined,
    status: typeof ref.status === "string" ? ref.status : undefined,
  }));
}

function isGeneratedSelectedElement(element: CanvasSelectedElement): boolean {
  const khanect = isRecord(element.customData?.khanect) ? element.customData.khanect : null;
  return khanect?.source === "canvas_artifact" || khanect?.source === "ai_scene";
}

function boundedRegeneratedText(refs: CanvasEvidenceRef[]): string {
  const snippet = refs.map((ref) => ref.snippet || ref.label || ref.id || "").find((value) => value.trim())?.trim() ?? "Linked evidence";
  return `Evidence refresh: ${snippet.slice(0, 180)}`;
}

export function KhanectCanvasWorkspace({ meeting, onBack, onOpenMeetings }: KhanectCanvasWorkspaceProps) {
  const [engineStatus, setEngineStatus] = useState<CanvasEngineStatus>("loading");
  const [peerCollaborators, setPeerCollaborators] = useState<Map<string, any>>(new Map());
  const socketRef = useRef<any>(null);
  const lastPointerSentRef = useRef<number>(0);

  const localUserId = useMemo(() => Math.random().toString(36).substring(2, 11), []);
  const localUserName = useMemo(() => `Member-${localUserId.substring(0, 4)}`, [localUserId]);
  const localUserColor = useMemo(() => {
    const hues = [16, 142, 217, 269, 329, 43];
    const chosenHue = hues[Math.floor(Math.random() * hues.length)];
    return `hsl(${chosenHue}, 85%, 60%)`;
  }, []);

  useEffect(() => {
    if (!meeting?.id) return;

    const socket = connectMeetingSocket({
      meetingId: meeting.id,
      onEvent: (event) => {
        if (event.type === "cursor_move") {
          const payload = event as unknown as {
            userId: string;
            name: string;
            x: number;
            y: number;
            color: string;
          };
          if (payload.userId !== localUserId) {
            setPeerCollaborators((prev) => {
              const next = new Map(prev);
              next.set(payload.userId, {
                pointer: { x: payload.x, y: payload.y },
                username: payload.name,
                color: payload.color,
                updatedAt: Date.now(),
              });
              return next;
            });
          }
        }
      },
      onResync: () => {},
      onStatus: () => {},
    });

    socketRef.current = socket;

    const cleanupInterval = setInterval(() => {
      setPeerCollaborators((prev) => {
        const now = Date.now();
        const next = new Map(prev);
        let changed = false;
        for (const [userId, collaborator] of prev.entries()) {
          if (now - collaborator.updatedAt > 6000) {
            next.delete(userId);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 3000);

    return () => {
      socket();
      socketRef.current = null;
      clearInterval(cleanupInterval);
    };
  }, [meeting?.id, localUserId]);

  const handleDotGridViewportChange = useCallback((viewport: { zoom: number; scrollX: number; scrollY: number }) => {
    const grid = dotGridRef.current;
    if (!grid) return;
    const size = `${Math.max(10, 24 * viewport.zoom)}px`;
    grid.style.backgroundSize = `${size} ${size}`;
    grid.style.backgroundPosition = `${viewport.scrollX}px ${viewport.scrollY}px`;
  }, []);

  const handlePointerUpdate = (pointer: { x: number; y: number }) => {
    const now = Date.now();
    if (now - lastPointerSentRef.current > 80) {
      lastPointerSentRef.current = now;
      if (socketRef.current && typeof socketRef.current.send === "function") {
        socketRef.current.send({
          type: "cursor_move",
          userId: localUserId,
          name: localUserName,
          color: localUserColor,
          x: pointer.x,
          y: pointer.y,
        });
      }
    }
  };

  const [activeTool, setActiveTool] = useState<CanvasToolId>("select");
  const [command, setCommand] = useState<CanvasEngineCommandRequest | null>(null);
  const [exportRequest, setExportRequest] = useState<{ id: number; format: CanvasVisualExportFormat } | null>(null);
  const [navigationRequest, setNavigationRequest] = useState<{ id: number; type: CanvasNavigationCommand; elementId?: string } | null>(null);
  const [exportStatus, setExportStatus] = useState<CanvasExportStatus>({ state: "idle" });
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [selectedElements, setSelectedElements] = useState<CanvasSelectedElement[]>([]);
  const [zoomValue, setZoomValue] = useState(1);
  const dotGridRef = useRef<HTMLDivElement | null>(null);
  const [evidenceMessage, setEvidenceMessage] = useState("");
  const [regenerationMessage, setRegenerationMessage] = useState("");
  const [imageIngestionMessage, setImageIngestionMessage] = useState("");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryMessage, setLibraryMessage] = useState("");
  const [layoutMessage, setLayoutMessage] = useState("");
  const [templateMessage, setTemplateMessage] = useState("");
  const [stickyText, setStickyText] = useState("Follow up with owner on open question");
  const [reviewMessage, setReviewMessage] = useState("");
  const [frameName, setFrameName] = useState("Section 1");
  const [frameMessage, setFrameMessage] = useState("");
  const [frameRevision, setFrameRevision] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activePanel, setActivePanel] = useState<CanvasPanelId | null>(null);
  const [mermaidRenderMessage, setMermaidRenderMessage] = useState("");
  const [aiSceneText, setAiSceneText] = useState(`{
  "title": "Action plan",
  "elements": [
    { "id": "goal", "type": "rectangle", "x": 120, "y": 120, "text": "Goal" },
    { "id": "next", "type": "arrow", "x": 320, "y": 156, "width": 120, "height": 0, "label": "next" },
    { "id": "owner", "type": "ellipse", "x": 470, "y": 120, "text": "Owner" }
  ]
}`);
  const [aiSceneRenderMessage, setAiSceneRenderMessage] = useState("");
  const latestSceneRef = useRef<CanvasSceneJson | null>(null);
  const persistence = useCanvasScenePersistence(meeting?.id);
  const statusTone = useMemo(() => (engineStatus === "ready" ? "default" : "secondary"), [engineStatus]);
  const saveTone = useMemo(() => (persistence.saveState === "failed" || persistence.saveState === "conflict" ? "destructive" : "secondary"), [persistence.saveState]);
  const exportTone = useMemo(() => (exportStatus.state === "error" || exportStatus.state === "unavailable" ? "destructive" : "secondary"), [exportStatus.state]);
  const saveIcon = useMemo(() => persistence.saveState === "saved" || persistence.saveState === "idle" ? CheckmarkCircle01Icon : persistence.saveState === "saving" ? Loading03Icon : AlertDiamondIcon, [persistence.saveState]);
  const statusIcon = useMemo(() => engineStatus === "ready" ? CheckmarkCircle01Icon : engineStatus === "loading" ? Loading03Icon : AlertDiamondIcon, [engineStatus]);
  const exportIcon = useMemo(() => exportStatus.state === "success" ? CheckmarkCircle01Icon : exportStatus.state === "exporting" ? Loading03Icon : AlertDiamondIcon, [exportStatus.state]);
  const sourceLabel = meeting ? "Meeting canvas" : "Standalone workspace";
  const sourceDescription = meeting ? `Opened from ${meeting.title}` : "No meeting selected";
  const mermaidSource = deriveMermaidSourceState({
    sourceType: persistence.scene?.source_type,
    sourceText: persistence.scene?.source_text,
    sceneJson: persistence.scene?.scene_json,
  });
  const canRenderEngine = !meeting || persistence.saveState !== "loading";
  const libraryItems = useMemo(() => filterCanvasLibraryItems(libraryQuery), [libraryQuery]);
  const currentSceneForOverview = latestSceneRef.current ?? persistence.scene?.scene_json;
  const sceneElementCount = Array.isArray(currentSceneForOverview?.elements) ? currentSceneForOverview.elements.length : 0;

  useEffect(() => {
    latestSceneRef.current = persistence.scene?.scene_json ?? null;
  }, [persistence.scene?.scene_json]);

  const activeFrames = useMemo(() => {
    void frameRevision;
    return listCanvasFrames(latestSceneRef.current ?? persistence.scene?.scene_json);
  }, [frameRevision, persistence.scene?.scene_json]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "?" && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) {
        event.preventDefault();
        setIsHelpOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleFocusFrame = (frameId: string) => {
    setNavigationRequest({
      id: Date.now(),
      type: "focus-element",
      elementId: frameId,
    });
  };

  const requestCommand = (type: CanvasEngineCommand) => {
    setCommand({ id: Date.now(), type });
  };

  const requestNavigation = (type: CanvasNavigationCommand) => {
    setNavigationRequest({ id: Date.now(), type });
  };

  const requestClear = () => {
    const confirmed = window.confirm("Clear this Khanect Canvas? This removes all objects from the scene and saves the empty canvas.");
    if (confirmed) requestCommand("clear");
  };

  const requestExport = (format: CanvasExportFormat) => {
    if (format === "slides") {
      const result = buildSlidesMarkdown(latestSceneRef.current ?? persistence.scene?.scene_json, meeting);
      if (!result.ok) {
        setExportStatus({ state: "unavailable", format, message: result.message });
        return;
      }
      try {
        triggerTextDownload(result.markdown, result.filename);
        setExportStatus({ state: "success", format, message: `Slides export started for ${result.frameCount} frame${result.frameCount === 1 ? "" : "s"}. PPTX binary is not available in this local build.` });
      } catch (error) {
        setExportStatus({ state: "error", format, message: error instanceof Error ? error.message : "Slides export failed." });
      }
      return;
    }

    if (format === "markdown") {
      try {
        const result = buildTechnicalMarkdown({ scene: latestSceneRef.current ?? persistence.scene?.scene_json, meeting, sourceType: persistence.scene?.source_type, sourceText: persistence.scene?.source_text, version: persistence.scene?.version });
        triggerTextDownload(result.markdown, result.filename);
        setExportStatus({ state: "success", format, message: "Technical Markdown export started. Source sync warnings included where needed." });
      } catch (error) {
        setExportStatus({ state: "error", format, message: error instanceof Error ? error.message : "Technical Markdown export failed." });
      }
      return;
    }

    setExportRequest({ id: Date.now(), format });
  };

  const openEvidenceRef = (ref: CanvasEvidenceRef) => {
    if (ref.type !== "transcript_segment" || !ref.id) {
      setEvidenceMessage("Evidence source cannot be opened from Canvas yet.");
      return;
    }

    try {
      window.sessionStorage.setItem("khanect.transcriptEvidenceTarget", JSON.stringify({ meetingId: ref.meetingId ?? meeting?.id, segmentId: ref.id }));
    } catch {
      // Non-fatal: navigation still opens meetings; highlight may be unavailable.
    }
    setEvidenceMessage(`Opening transcript source ${ref.id}.`);
    onOpenMeetings?.();
  };

  const requestRegenerateSelected = () => {
    const currentScene = latestSceneRef.current ?? persistence.scene?.scene_json;
    const sceneElements = Array.isArray(currentScene?.elements) ? currentScene.elements : [];
    if (!currentScene || sceneElements.length === 0) {
      setRegenerationMessage("Regeneration unavailable until canvas scene loads.");
      return;
    }

    const targets = selectedElements.filter(isGeneratedSelectedElement).slice(0, 5);
    if (targets.length === 0) {
      setRegenerationMessage("Select generated canvas objects with linked evidence before regenerating.");
      return;
    }

    const targetText = new Map<string, string>();
    for (const target of targets) {
      const refs = evidenceRefsForSelectedElement(target).filter((ref) => ref.status !== "missing" && (ref.snippet || ref.label || ref.id));
      if (refs.length) targetText.set(target.id, boundedRegeneratedText(refs));
    }

    if (targetText.size === 0) {
      setRegenerationMessage("Selected generated objects have no valid linked context to regenerate from.");
      return;
    }

    let changed = false;
    const targetIds = new Set(targetText.keys());
    const nextElements = sceneElements.map((element) => {
      if (!isRecord(element) || typeof element.id !== "string") return element;
      const text = targetText.get(element.id) ?? targetText.get(element.id.replace(/-label$/, ""));
      const siblingText = targetText.get(`${element.id.replace(/-label$/, "")}`);
      const replacement = text ?? (targetIds.has(element.id.replace(/-label$/, "")) ? siblingText : undefined);
      if (!replacement || element.type !== "text") return element;
      changed = true;
      return {
        ...element,
        text: replacement,
        originalText: replacement,
        version: typeof element.version === "number" ? element.version + 1 : 1,
      };
    });

    if (!changed) {
      setRegenerationMessage("Linked context found, but selected objects have no editable text labels to update.");
      return;
    }

    const nextScene = { ...currentScene, elements: nextElements };
    latestSceneRef.current = nextScene;
    setRegenerationMessage(`Regenerated ${targetText.size} selected object${targetText.size === 1 ? "" : "s"} from linked context.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestImageAdd = (files: FileList | File[] | null | undefined, source: "upload" | "paste" | "drop") => {
    const fileArray = Array.from(files ?? []);
    const imageFile = fileArray.find((file) => file.type.startsWith("image/"));
    if (!imageFile) {
      setImageIngestionMessage(source === "paste" ? "No supported image file found on clipboard." : "No supported image file found. Use PNG, JPEG, WebP, GIF, or SVG.");
      return;
    }

    setImageIngestionMessage(`Adding ${imageFile.name || "image"} from ${source}...`);
    setCommand({ id: Date.now(), type: "add-image-file", file: imageFile });
  };

  const requestImageUpload = (event: ChangeEvent<HTMLInputElement>) => {
    requestImageAdd(event.target.files, "upload");
    event.target.value = "";
  };

  const handleCanvasPaste = (event: ClipboardEvent<HTMLElement>) => {
    const files = Array.from(event.clipboardData.files);
    if (!files.some((file) => file.type.startsWith("image/"))) return;
    event.preventDefault();
    requestImageAdd(files, "paste");
  };

  const handleCanvasDrop = (event: DragEvent<HTMLElement>) => {
    const files = Array.from(event.dataTransfer.files);
    if (files.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    requestImageAdd(files, "drop");
  };

  const applySmartLayout = (operation: "left-to-right" | "top-down" | "tidy") => {
    if (!canRenderEngine) {
      setLayoutMessage("Smart layout waits for saved scene load.");
      return;
    }

    const currentScene = latestSceneRef.current ?? persistence.scene?.scene_json;
    const result = operation === "tidy" ? tidyCanvasScene(currentScene) : autoLayoutCanvasScene(currentScene, operation);
    setLayoutMessage(result.message);
    if (!result.changed) return;
    latestSceneRef.current = result.scene;
    setCommand({ id: Date.now(), type: "replace-scene", scene: result.scene });
    persistence.scheduleSave(result.scene);
  };

  const requestTemplateInsert = (templateId: CanvasTemplateId) => {
    if (!canRenderEngine) {
      setTemplateMessage("Template insert waits for saved scene load.");
      return;
    }

    const currentCount = Array.isArray(latestSceneRef.current?.elements) ? latestSceneRef.current.elements.length : 0;
    const offset = (currentCount % 5) * 28;
    const nextScene = buildTemplateScene(templateId, latestSceneRef.current ?? persistence.scene?.scene_json, offset, offset);
    latestSceneRef.current = nextScene;
    const template = CANVAS_TEMPLATES.find((item) => item.id === templateId);
    setTemplateMessage(`Inserted ${template?.label ?? templateId} template.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
    setActivePanel(null);
  };

  const requestNamedFrame = () => {
    if (!canRenderEngine) {
      setFrameMessage("Named frames wait for saved scene load.");
      return;
    }
    const currentCount = Array.isArray(latestSceneRef.current?.elements) ? latestSceneRef.current.elements.length : 0;
    const offset = (currentCount % 5) * 36;
    const nextName = frameName.trim() || `Section ${activeFrames.length + 1}`;
    const nextScene = buildNamedFrameScene(latestSceneRef.current ?? persistence.scene?.scene_json, nextName, 120 + offset, 120 + offset);
    latestSceneRef.current = nextScene;
    const nextFrames = listCanvasFrames(nextScene);
    const createdFrame = nextFrames[nextFrames.length - 1];
    setFrameMessage(`Added frame “${nextName}”. Use it as a slide/section boundary and drag board content inside it.`);
    setFrameName(`Section ${nextFrames.length + 1}`);
    setFrameRevision((value) => value + 1);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
    if (createdFrame) {
      setNavigationRequest({ id: Date.now() + 1, type: "focus-element", elementId: createdFrame.id });
    }
    setActivePanel(null);
  };

  const requestMeetingFrameSet = () => {
    if (!canRenderEngine) {
      setFrameMessage("Frame set waits for saved scene load.");
      return;
    }
    const names = ["Overview", "Workflow", "Decisions", "Actions"];
    let nextScene: CanvasSceneJson = latestSceneRef.current ?? persistence.scene?.scene_json ?? {};
    const startIndex = listCanvasFrames(nextScene).length;
    names.forEach((name, index) => {
      const x = 120 + (index % 2) * 1040;
      const y = 120 + Math.floor(index / 2) * 640;
      nextScene = buildNamedFrameScene(nextScene, `${startIndex + index + 1}. ${name}`, x, y);
    });
    latestSceneRef.current = nextScene;
    const nextFrames = listCanvasFrames(nextScene);
    setFrameMessage("Added meeting frame set: Overview, Workflow, Decisions, Actions.");
    setFrameName(`Section ${nextFrames.length + 1}`);
    setFrameRevision((value) => value + 1);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
    const firstNewFrame = nextFrames[startIndex];
    if (firstNewFrame) {
      setNavigationRequest({ id: Date.now() + 1, type: "focus-element", elementId: firstNewFrame.id });
    }
    setActivePanel(null);
  };

  const requestStickyNote = () => {
    if (!canRenderEngine) {
      setReviewMessage("Sticky notes wait for saved scene load.");
      return;
    }
    const currentCount = Array.isArray(latestSceneRef.current?.elements) ? latestSceneRef.current.elements.length : 0;
    const offset = (currentCount % 6) * 26;
    const nextScene = buildStickyNoteScene(stickyText, latestSceneRef.current ?? persistence.scene?.scene_json, 180 + offset, 180 + offset);
    latestSceneRef.current = nextScene;
    setReviewMessage("Added sticky note.");
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestSectionWidget = (type: SectionWidgetType) => {
    if (!canRenderEngine) {
      setReviewMessage("Section widgets wait for saved scene load.");
      return;
    }
    const currentCount = Array.isArray(latestSceneRef.current?.elements) ? latestSceneRef.current.elements.length : 0;
    const offset = (currentCount % 4) * 32;
    const nextScene = buildSectionWidgetScene(type, latestSceneRef.current ?? persistence.scene?.scene_json, 220 + offset, 220 + offset);
    latestSceneRef.current = nextScene;
    const label = SECTION_WIDGETS.find((item) => item.type === type)?.label ?? type;
    setReviewMessage(`Added ${label} section widget.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestClusterStickies = () => {
    const currentScene = latestSceneRef.current ?? persistence.scene?.scene_json;
    const result = clusterStickyNotes(currentScene);
    latestSceneRef.current = result.scene;
    const total = Object.values(result.counts).reduce((sum, count) => sum + count, 0);
    setReviewMessage(total ? `Clustered ${total} sticky note${total === 1 ? "" : "s"}: ${result.counts.decision} decisions, ${result.counts.risk} risks, ${result.counts.action} actions, ${result.counts.theme} themes, ${result.counts.open_question} open questions.` : "No sticky notes found to cluster.");
    setCommand({ id: Date.now(), type: "replace-scene", scene: result.scene });
    persistence.scheduleSave(result.scene);
  };

  const applySelectedReview = (nextScene: CanvasSceneJson, message: string) => {
    latestSceneRef.current = nextScene;
    setReviewMessage(message);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestSelectedComment = (text: string) => applySelectedReview(addReviewCommentToScene(latestSceneRef.current ?? persistence.scene?.scene_json, selectedElements.map((element) => element.id), text), "Added comment to selected object.");
  const requestSelectedAnnotation = (text: string) => applySelectedReview(addReviewAnnotationToScene(latestSceneRef.current ?? persistence.scene?.scene_json, selectedElements.map((element) => element.id), text), "Added annotation to selected object.");
  const requestSelectedVotePriority = (voteDelta: number, priority?: CanvasReviewPriority) => applySelectedReview(setReviewVotePriority(latestSceneRef.current ?? persistence.scene?.scene_json, selectedElements.map((element) => element.id), voteDelta, priority), "Updated selected object votes/priority.");

  const requestLibraryInsert = (item: CanvasLibraryItem) => {
    if (!canRenderEngine) {
      setLibraryMessage("Library unavailable while saved scene loads.");
      return;
    }

    const currentCount = Array.isArray(latestSceneRef.current?.elements) ? latestSceneRef.current.elements.length : 0;
    const offset = (currentCount % 6) * 24;
    const nextScene = buildLibraryScene(item, latestSceneRef.current ?? persistence.scene?.scene_json, 140 + offset, 140 + offset);
    latestSceneRef.current = nextScene;
    setLibraryMessage(`Inserted ${item.label} library ${item.kind}.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestMermaidRender = () => {
    const result = convertMermaidToCanvasScene(mermaidSource.source);
    if (!result.ok) {
      setMermaidRenderMessage(`Mermaid render failed safely: ${result.error}`);
      return;
    }

    const mergedScene = mergeMermaidSceneIntoCanvas(latestSceneRef.current ?? persistence.scene?.scene_json, result.scene);
    latestSceneRef.current = mergedScene;
    setMermaidRenderMessage(
      `Rendered ${result.nodeCount} nodes and ${result.edgeCount} connectors into editable canvas objects.${result.warnings.length ? ` ${result.warnings.length} unsupported line(s) skipped.` : ""}`,
    );
    setCommand({ id: Date.now(), type: "replace-scene", scene: mergedScene });
    persistence.scheduleSave(mergedScene);
  };

  const requestAiSceneRender = () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(aiSceneText);
    } catch (error) {
      setAiSceneRenderMessage(`AI scene failed safely: ${error instanceof Error ? error.message : "Invalid JSON."}`);
      return;
    }

    const result = convertAiSceneToCanvasScene(parsed);
    if (!result.ok) {
      setAiSceneRenderMessage(`AI scene failed safely: ${result.error}`);
      return;
    }

    const mergedScene = mergeAiSceneIntoCanvas(latestSceneRef.current ?? persistence.scene?.scene_json, result.scene);
    latestSceneRef.current = mergedScene;
    setAiSceneRenderMessage(`Rendered ${result.elementCount} AI scene objects from ${result.title} into editable canvas objects.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: mergedScene });
    persistence.scheduleSave(mergedScene);
  };

  return (
    <main className="h-screen overflow-hidden bg-zinc-950 text-zinc-50" aria-label="Khanect Canvas workspace">
      <div className="flex h-full flex-col">
        <header className="flex min-h-12 flex-wrap items-center gap-2 border-b border-zinc-200 bg-white/95 px-3 text-zinc-900 shadow-sm backdrop-blur md:px-4">
          <Button variant="outline" size="sm" onClick={onBack} className="h-8 border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100">
            <HugeiconsIcon icon={ArrowLeft02Icon} data-icon="inline-start" strokeWidth={1.5} />
            Command
          </Button>
          <Separator orientation="vertical" className="hidden min-h-6 bg-zinc-200 md:block" />
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 font-heading text-xs font-semibold text-zinc-700">
              KC
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-500">{sourceLabel}</p>
              <h1 className="truncate font-heading text-sm font-semibold tracking-tight">Khanect Canvas</h1>
              <p className="sr-only">{sourceDescription}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={saveTone} className="font-mono text-[11px]">
              <HugeiconsIcon icon={saveIcon} size={12} /> {saveLabel(persistence.saveState)}
            </Badge>
            <Badge variant={statusTone} className="font-mono text-[11px]">
              <HugeiconsIcon icon={statusIcon} size={12} /> {statusLabel(engineStatus)}
            </Badge>
            <Badge variant={exportTone} className="hidden max-w-72 truncate font-mono text-[11px] md:inline-flex">
              <HugeiconsIcon icon={exportIcon} size={12} /> {exportLabel(exportStatus)}
            </Badge>
            <Button variant="ghost" size="sm" onClick={() => setIsHelpOpen(true)} className="h-8 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 inline-flex">
              <HugeiconsIcon icon={HelpCircleIcon} size={14} /> Help Guide
            </Button>
            <Button variant="ghost" size="sm" onClick={onOpenMeetings} className="hidden h-8 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 sm:inline-flex">
              <HugeiconsIcon icon={Calendar01Icon} size={14} /> Open Meetings
            </Button>
          </div>
        </header>

        <CanvasMobileNotice />

        <section className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(0,1fr)_auto]" aria-label="Canvas editor shell">
          <section
            className="relative order-1 min-h-[calc(100vh-9rem)] overflow-hidden bg-[#f8faf7] lg:min-h-0"
            aria-label="Blank Khanect Canvas surface"
            onPasteCapture={handleCanvasPaste}
            onDragOver={(event) => event.preventDefault()}
            onDropCapture={handleCanvasDrop}
          >
            <div
              ref={dotGridRef}
              className="pointer-events-none absolute inset-0 z-0"
              aria-hidden="true"
              style={{
                backgroundImage: "radial-gradient(circle at 1px 1px, rgba(15,23,42,0.16) 1.2px, transparent 0)",
                backgroundSize: "24px 24px",
                backgroundPosition: "0px 0px",
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              className="sr-only"
              aria-label="Upload image to canvas"
              onChange={requestImageUpload}
            />
            <div className="pointer-events-auto absolute left-4 top-4 z-30 flex items-center gap-1 rounded-full border border-zinc-200/80 bg-white/90 p-1 text-zinc-900 shadow-lg backdrop-blur" aria-label="Canvas top-left actions">
              <Button type="button" size="sm" variant={activePanel ? "secondary" : "outline"} aria-expanded={Boolean(activePanel)} aria-controls="canvas-board-menu" onClick={() => setActivePanel(activePanel ? null : "templates")} className="h-9 rounded-full px-3 text-xs font-semibold">
                <HugeiconsIcon icon={Menu01Icon} size={14} /> Board menu
              </Button>
              <div className="mx-0.5 h-6 w-px bg-zinc-200" aria-hidden="true" />
              <Button type="button" size="sm" variant={activePanel === "inspector" ? "secondary" : "ghost"} aria-label="Open inspector" onClick={() => setActivePanel(activePanel === "inspector" ? null : "inspector")} className="h-9 w-9 rounded-full p-0">
                <HugeiconsIcon icon={Search02Icon} size={16} />
              </Button>
              <span className="hidden px-2 text-[11px] text-zinc-500 sm:inline" aria-live="polite">{saveLabel(persistence.saveState)} · {statusLabel(engineStatus)}</span>
            </div>
            <div className="pointer-events-auto absolute bottom-5 left-64 z-20 w-44 rounded-2xl border border-zinc-200/80 bg-white/92 p-2 text-xs text-zinc-700 shadow-lg backdrop-blur" aria-label="Canvas zoom and navigation controls">
              <div className="mb-2 rounded-xl border border-zinc-200 bg-zinc-50 p-2" aria-label="Canvas minimap overview">
                <div className="relative h-16 overflow-hidden rounded-lg bg-[radial-gradient(circle_at_1px_1px,rgba(15,23,42,0.16)_1px,transparent_0)] bg-[length:10px_10px]">
                  <HugeiconsIcon icon={SquareIcon} size={14} className="absolute left-4 top-3 text-blue-500" />
                  <HugeiconsIcon icon={CircleIcon} size={14} className="absolute bottom-3 right-4 text-amber-500" />
                </div>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500"><HugeiconsIcon icon={LayersIcon} size={10} className="mr-1 inline" /> {sceneElementCount} objects</p>
              </div>
              <div className="grid grid-cols-[2rem_1fr_2rem] items-center gap-1" aria-label="Canvas minimap zoom controls">
                <Button type="button" size="sm" variant="ghost" aria-label="Zoom out" onClick={() => requestNavigation("zoom-out")} disabled={engineStatus !== "ready"} className="h-8 px-0 text-sm font-semibold">-</Button>
                <Button type="button" size="sm" variant="ghost" aria-label="Reset zoom to 100%" title="Reset zoom to 100%" onClick={() => requestNavigation("zoom-reset")} disabled={engineStatus !== "ready"} className="h-8 px-2 font-mono text-xs font-semibold text-zinc-700">{Math.round(zoomValue * 100)}%</Button>
                <Button type="button" size="sm" variant="ghost" aria-label="Zoom in" onClick={() => requestNavigation("zoom-in")} disabled={engineStatus !== "ready"} className="h-8 px-0 text-sm font-semibold">+</Button>
              </div>
            </div>
            {activePanel ? <aside id="canvas-board-menu" className="pointer-events-auto absolute left-4 top-16 z-30 max-h-[calc(100%-8rem)] w-[min(46rem,calc(100%-2rem))] overflow-auto rounded-3xl border border-zinc-200 bg-white/95 p-4 text-zinc-900 shadow-2xl backdrop-blur" aria-label="Canvas board menu">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-zinc-500">Board menu</p>
                  <h2 className="font-heading text-sm font-semibold"><HugeiconsIcon icon={Add02Icon} size={14} className="mr-1 inline" /> Create, import, export</h2>
                </div>
                <Button type="button" size="sm" variant="ghost" onClick={() => setActivePanel(null)} aria-label="Close board menu" className="h-8 rounded-full px-2"><HugeiconsIcon icon={MultiplicationSignIcon} size={16} /></Button>
              </div>
              <div className="grid gap-4 md:grid-cols-[11rem_minmax(0,1fr)]">
                <nav className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-2" aria-label="Canvas board menu sections">
                  {([
                    { group: "Start", items: [["starter", "Start", PlayIcon], ["templates", "Templates", LayoutGridIcon]] },
                    { group: "Create", items: [["frames", "Frames", FramerIcon], ["library", "Library", File02Icon]] },
                    { group: "Improve", items: [["layout", "Layout", MagicWandIcon], ["review", "Review", Comment01Icon]] },
                    { group: "Import / AI", items: [["mermaid", "Mermaid", WorkflowSquare03Icon], ["ai", "AI JSON", AiBrain01Icon]] },
                    { group: "Inspect", items: [["inspector", "Inspector", Search02Icon]] },
                  ] as Array<{ group: string; items: Array<[CanvasPanelId, string, React.ComponentProps<typeof HugeiconsIcon>["icon"]]> }>).map((section) => (
                    <div key={section.group} className="space-y-1">
                      <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">{section.group}</p>
                      {section.items.map(([panel, label, icon]) => (
                        <Button key={panel} type="button" size="sm" variant={activePanel === panel ? "secondary" : "ghost"} aria-controls={`canvas-panel-${panel}`} onClick={() => setActivePanel(panel)} className="h-8 w-full justify-start rounded-xl px-2 text-xs">
                          <HugeiconsIcon icon={icon} size={14} aria-hidden="true" /> {label}
                        </Button>
                      ))}
                    </div>
                  ))}
                </nav>
                <div className="min-w-0">
            {activePanel === "starter" ? <div id="canvas-panel-starter" className="space-y-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={PaintBoardIcon} size={12} /> Blank canvas</Badge>
                <Badge variant="secondary" className="font-mono text-[10px]"><HugeiconsIcon icon={CheckmarkCircle01Icon} size={12} /> {saveLabel(persistence.saveState)}</Badge>
                <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={PencilEdit01Icon} size={12} /> Tool: {activeTool}</Badge>
              </div>
              <h2 className="font-heading text-base font-semibold"><HugeiconsIcon icon={PencilEdit01Icon} size={18} className="inline mr-2" /> Start drawing with shape, connector, text, freehand, or eraser tools.</h2>
              <p className="mt-1 text-sm text-zinc-600"><HugeiconsIcon icon={CommandIcon} size={14} className="mr-1 inline" /> {meeting ? `Meeting context: ${meeting.title}. ` : ""}Edits save to a versioned meeting scene; use Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, Delete, and Space/Hand for common edit actions.</p>
              <p className="mt-2 text-xs text-zinc-500" aria-live="polite">{exportLabel(exportStatus)}</p>
              <div className="pointer-events-auto mt-3 flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={engineStatus !== "ready"}>
                  <HugeiconsIcon icon={Image01Icon} size={14} /> Upload image
                </Button>
                <span className="text-[11px] text-zinc-500">Paste or drop images here. URLs unsupported.</span>
              </div>
              {imageIngestionMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{imageIngestionMessage}</p> : null}
            </div> : null}
            {activePanel === "frames" ? <section id="canvas-panel-frames" className="space-y-3" aria-label="Frame and export controls">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]"><HugeiconsIcon icon={FramerIcon} size={12} /> Frames</Badge>
                <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={Presentation01Icon} size={12} /> slides-ready export</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold"><HugeiconsIcon icon={FramerIcon} size={16} className="inline mr-2" /> Frames organize large boards into sections</h2>
              <p className="mt-1 text-xs text-zinc-600">A frame is a transparent slide-sized boundary. Put related diagrams inside one frame, then jump/export by frame order.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-3" aria-label="Frame workflow steps">
                {[
                  ["1", "Create", "Add a named frame or meeting set."],
                  ["2", "Fill", "Drag diagrams and notes inside."],
                  ["3", "Use", "Jump via outline or export slides."],
                ].map(([step, title, text]) => (
                  <div key={step} className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700">
                    <span className="mb-2 flex size-6 items-center justify-center rounded-full bg-white font-mono text-[11px] font-semibold text-blue-700 ring-1 ring-blue-100">{step}</span>
                    <strong className="block font-semibold text-zinc-900">{title}</strong>
                    <span className="mt-1 block text-zinc-500">{text}</span>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-2xl border border-zinc-200 bg-white p-3">
                <h3 className="mb-2 flex items-center gap-1.5 font-heading text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500"><HugeiconsIcon icon={Add02Icon} size={12} /> Create frame</h3>
                <input
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                  aria-label="Frame or section title"
                  placeholder="Section 1, Architecture flow, Risks, Decisions..."
                  value={frameName}
                  onChange={(event) => setFrameName(event.target.value)}
                />
                <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Frame title presets">
                  {["Overview", "Workflow", "Risks", "Decisions", "Actions"].map((label) => (
                    <Button key={label} type="button" size="sm" variant="ghost" onClick={() => setFrameName(label)} className="h-7 rounded-full px-2 text-[11px] text-zinc-600">{label}</Button>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2" aria-label="Frame create actions">
                  <Button type="button" size="sm" variant="default" onClick={requestNamedFrame} disabled={!canRenderEngine}><HugeiconsIcon icon={FramerIcon} size={14} /> Add frame</Button>
                  <Button type="button" size="sm" variant="outline" onClick={requestMeetingFrameSet} disabled={!canRenderEngine}><HugeiconsIcon icon={LayoutGridIcon} size={14} /> Add meeting set</Button>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-3">
                <h3 className="mb-2 flex items-center gap-1.5 font-heading text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500"><HugeiconsIcon icon={Presentation01Icon} size={12} /> Export board</h3>
                <p className="mb-3 text-xs text-zinc-500">Slides use frame order. Markdown exports full board notes and metadata.</p>
                <div className="flex flex-wrap gap-2" aria-label="Frame export actions">
                  <Button type="button" size="sm" variant="outline" onClick={() => requestExport("slides")} disabled={!canRenderEngine || activeFrames.length === 0}><HugeiconsIcon icon={Presentation01Icon} size={14} /> Export slides</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => requestExport("markdown")} disabled={!canRenderEngine}><HugeiconsIcon icon={CodeIcon} size={14} /> Export Markdown</Button>
                </div>
              </div>
              {!canRenderEngine ? <p className="mt-2 text-xs text-amber-700">Frames wait for saved scene load.</p> : null}
              {frameMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{frameMessage}</p> : null}

              <div className="mt-4 rounded-2xl border border-zinc-200 bg-white p-3">
                <h3 className="font-heading text-xs font-semibold text-zinc-500 uppercase tracking-[0.18em] mb-2 flex items-center gap-1.5">
                  <HugeiconsIcon icon={LayersIcon} size={12} /> Board Map Outline ({activeFrames.length})
                </h3>
                {activeFrames.length > 0 ? (
                  <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1" role="navigation" aria-label="Frame map outline">
                    {activeFrames.map((frame) => (
                      <Button
                        key={frame.id}
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-9 justify-between text-left text-zinc-700 bg-zinc-50/70 border border-zinc-200/50 hover:bg-blue-50 hover:text-blue-900 hover:border-blue-200 px-2.5 rounded-xl text-xs w-full"
                        onClick={() => handleFocusFrame(frame.id)}
                      >
                        <span className="min-w-0 truncate font-medium flex items-center gap-1.5">
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-white font-mono text-[10px] text-zinc-500 ring-1 ring-zinc-200">{frame.order + 1}</span>
                          <HugeiconsIcon icon={FramerIcon} size={12} className="text-zinc-400 shrink-0" />
                          <span className="truncate">{frame.name}</span>
                        </span>
                        <span className="shrink-0 text-[10px] text-zinc-400 font-mono">Jump →</span>
                      </Button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400 italic">No frames yet. Add one frame per topic or slide-sized section.</p>
                )}
              </div>
            </section> : null}
            {activePanel === "layout" ? <section id="canvas-panel-layout" className="space-y-3" aria-label="Smart layout controls">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]"><HugeiconsIcon icon={MagicWandIcon} size={12} /> Smart layout</Badge>
                <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={AiBrain03Icon} size={12} /> generated objects</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold"><HugeiconsIcon icon={MagicWandIcon} size={16} className="inline mr-2" /> Clean generated diagrams</h2>
              <p className="mt-1 text-xs text-zinc-600">Auto-layout and tidy move generated shapes and labels while preserving manual edits, image files, evidence refs, and custom metadata.</p>
              <div className="mt-3 flex flex-wrap gap-2" aria-label="Smart layout actions">
                <Button type="button" size="sm" variant="outline" onClick={() => applySmartLayout("left-to-right")} disabled={!canRenderEngine}><HugeiconsIcon icon={ArrowRightDoubleIcon} size={14} /> Left-to-right</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => applySmartLayout("top-down")} disabled={!canRenderEngine}><HugeiconsIcon icon={ArrowDownDoubleIcon} size={14} /> Top-down</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => applySmartLayout("tidy")} disabled={!canRenderEngine}><HugeiconsIcon icon={MagicWandIcon} size={14} /> Tidy</Button>
              </div>
              {!canRenderEngine ? <p className="mt-2 text-xs text-amber-700">Smart layout waits for saved scene load.</p> : null}
              {layoutMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{layoutMessage}</p> : null}
            </section> : null}
            {activePanel === "library" ? <section id="canvas-panel-library" className="space-y-3" aria-label="Khanect technical library">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]"><HugeiconsIcon icon={File02Icon} size={12} /> Library</Badge>
                <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={ShapesIcon} size={12} /> technical symbols</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold"><HugeiconsIcon icon={File02Icon} size={16} className="inline mr-2" /> Khanect technical library</h2>
              <p className="mt-1 text-xs text-zinc-600">Search bounded first-party icons and shapes. Inserted items stay editable and save with scene JSON.</p>
              <input
                className="mt-3 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                aria-label="Search Khanect technical library"
                placeholder="Search users, API, database..."
                value={libraryQuery}
                onChange={(event) => setLibraryQuery(event.target.value)}
              />
              {libraryItems.length ? (
                <div className="mt-3 grid grid-cols-2 gap-2" role="list" aria-label="Khanect library results">
                  {libraryItems.map((item) => {
                    const libraryIconMap: Record<string, React.ComponentProps<typeof HugeiconsIcon>['icon']> = {
                      UserGroupIcon,
                      MonitorDotIcon,
                      ServerStack01Icon,
                      Database02Icon,
                      QueueIcon,
                      Settings01Icon,
                      AiBrain01Icon,
                      Search02Icon,
                      Folder01Icon,
                      CloudIcon,
                      WorkflowSquare03Icon,
                      DiamondIcon,
                    };
                    const icon = libraryIconMap[item.iconName] ?? File02Icon;
                    return (
                    <Button key={item.id} type="button" variant="outline" size="sm" className="h-auto justify-start border-zinc-300 bg-white p-2 text-left text-zinc-900 hover:bg-zinc-100" onClick={() => requestLibraryInsert(item)} disabled={!canRenderEngine}>
                      <HugeiconsIcon icon={icon} size={14} className="mr-2 shrink-0" />
                      <span>
                        <span className="block text-xs font-semibold">{item.label}</span>
                        <span className="block text-[10px] uppercase tracking-wide text-zinc-500">{item.kind}</span>
                      </span>
                    </Button>
                  );
                  })}
                </div>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed border-zinc-300 p-3 text-xs text-zinc-500" role="status"><HugeiconsIcon icon={Search02Icon} size={16} className="mr-2 inline" /> No library symbols match "{libraryQuery}". Try users, API, database, queue, cache, worker, AI model, search, storage, server, or cloud.</p>
              )}
              {!canRenderEngine ? <p className="mt-2 text-xs text-amber-700">Library insert waits for saved scene load.</p> : null}
              {libraryMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{libraryMessage}</p> : null}
            </section> : null}
            {activePanel === "inspector" ? <section id="canvas-panel-inspector" className="space-y-3" aria-label="Element inspector panel">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]"><HugeiconsIcon icon={Search02Icon} size={12} /> Inspector</Badge>
                <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={Cursor01Icon} size={12} /> select to inspect</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold"><HugeiconsIcon icon={Search02Icon} size={16} className="inline mr-2" /> Element Inspector</h2>
              <p className="mt-1 text-xs text-zinc-600">Select elements on the canvas to inspect their properties, evidence links, comments, annotations, and priority.</p>
              {selectedElements.length > 0 ? (
                <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
                  <HugeiconsIcon icon={Search02Icon} size={14} className="mr-1 inline" /> {selectedElements.length} element{selectedElements.length !== 1 ? "s" : ""} selected — see inspector panel on the right.
                </div>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed border-zinc-300 p-3 text-xs text-zinc-500">Click any shape, text, or connector on the canvas to open the inspector.</p>
              )}
            </section> : null}
            {activePanel === "review" ? <section id="canvas-panel-review" className="space-y-3" aria-label="Review widgets panel">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]"><HugeiconsIcon icon={Comment01Icon} size={12} /> Review widgets</Badge>
                <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={StickyNoteIcon} size={12} /> comments + stickies</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold"><HugeiconsIcon icon={Comment01Icon} size={16} className="inline mr-2" /> Meeting review tools</h2>
              <p className="mt-1 text-xs text-zinc-600">Add portable sticky notes, cluster them locally, and insert persistent section widgets.</p>
              <input
                className="mt-3 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                aria-label="Sticky note text"
                value={stickyText}
                onChange={(event) => setStickyText(event.target.value)}
              />
              <div className="mt-3 flex flex-wrap gap-2" aria-label="Review widget actions">
                <Button type="button" size="sm" variant="outline" onClick={requestStickyNote} disabled={!canRenderEngine}><HugeiconsIcon icon={StickyNoteIcon} size={14} /> Add sticky note</Button>
                <Button type="button" size="sm" variant="outline" onClick={requestClusterStickies} disabled={!canRenderEngine}><HugeiconsIcon icon={LayoutGridIcon} size={14} /> Cluster stickies</Button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2" role="list" aria-label="Section widget catalog">
                {SECTION_WIDGETS.map((section) => {
                  const sectionIcons: Record<string, React.ComponentProps<typeof HugeiconsIcon>['icon']> = {
                    agenda: Calendar01Icon,
                    decisions: CheckmarkCircle01Icon,
                    risks: AlertDiamondIcon,
                    action_items: Task01Icon,
                    open_questions: HelpCircleIcon,
                    parking_lot: Archive01Icon,
                  };
                  return (
                  <Button key={section.type} type="button" variant="outline" size="sm" className="h-auto justify-start border-zinc-300 bg-white p-2 text-left text-zinc-900 hover:bg-zinc-100" onClick={() => requestSectionWidget(section.type)} disabled={!canRenderEngine}>
                    <HugeiconsIcon icon={sectionIcons[section.type] ?? Comment01Icon} size={14} className="mr-2" /> {section.label}
                  </Button>
                );
                })}
              </div>
              {reviewMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{reviewMessage}</p> : null}
            </section> : null}
            {activePanel === "templates" ? <section id="canvas-panel-templates" className="space-y-3" aria-label="Canvas template catalog">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]"><HugeiconsIcon icon={LayoutGridIcon} size={12} /> Templates</Badge>
                <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={PencilEdit01Icon} size={12} /> editable starters</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold"><HugeiconsIcon icon={LayoutGridIcon} size={16} className="inline mr-2" /> Starter templates</h2>
              <p className="mt-1 text-xs text-zinc-600">Insert editable architecture, flowchart, swimlane, roadmap, decision tree, and action board diagrams with attached connectors.</p>
              <div className="mt-3 grid grid-cols-2 gap-2" role="list" aria-label="Canvas template results">
                {CANVAS_TEMPLATES.map((template) => {
                  const templateIconMap: Record<string, React.ComponentProps<typeof HugeiconsIcon>['icon']> = {
                    ServerStack01Icon,
                    WorkflowSquare03Icon,
                    LayoutGridIcon,
                    Route02Icon,
                    GitBranchIcon,
                    Task01Icon,
                  };
                  const icon = templateIconMap[template.iconName] ?? LayoutGridIcon;
                  return (
                  <Button key={template.id} type="button" variant="outline" size="sm" className="h-auto justify-start border-zinc-300 bg-white p-2 text-left text-zinc-900 hover:bg-zinc-100" onClick={() => requestTemplateInsert(template.id)} disabled={!canRenderEngine}>
                    <HugeiconsIcon icon={icon} size={14} className="mr-2 shrink-0" />
                    <span>
                      <span className="block text-xs font-semibold">{template.label}</span>
                      <span className="block text-[10px] leading-4 text-zinc-500">{template.description}</span>
                    </span>
                  </Button>
                );
                })}
              </div>
              {!canRenderEngine ? <p className="mt-2 text-xs text-amber-700">Template insert waits for saved scene load.</p> : null}
              {templateMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{templateMessage}</p> : null}
            </section> : null}
            {activePanel === "mermaid" ? <section id="canvas-panel-mermaid" className="space-y-3" aria-label="Mermaid source panel">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant={mermaidSource.isMermaid ? "default" : "secondary"} className="font-mono text-[10px]"><HugeiconsIcon icon={WorkflowSquare03Icon} size={12} /> Mermaid source</Badge>
                <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={CodeIcon} size={12} /> {mermaidSource.sourceType}</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold"><HugeiconsIcon icon={WorkflowSquare03Icon} size={16} className="inline mr-2" /> Original Mermaid fallback</h2>
              <p className="mt-1 text-xs text-zinc-600">{mermaidSource.message}</p>
              <p className="mt-1 text-xs text-zinc-500">Supported now: flowchart/graph TD, TB, LR, RL, BT with simple nodes, labels, and arrows. Unsupported syntax fails or is reported without changing the saved scene.</p>
              <p className="mt-1 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800"><HugeiconsIcon icon={AlertDiamondIcon} size={14} className="mr-1 inline" /> Source sync warning: rendering Mermaid into canvas is supported for simple diagrams; reverse sync from arbitrary canvas edits back to Mermaid is unsupported.</p>
              {mermaidSource.source ? (
                <>
                  <p className="mt-3 text-xs text-zinc-500"><HugeiconsIcon icon={CodeIcon} size={14} className="mr-1 inline" /> Mermaid source code</p>
                  <pre className="mt-1 max-h-28 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-900 p-3 font-mono text-[11px] text-zinc-50" aria-label="Original Mermaid source">{mermaidSource.source}</pre>
                  <Button type="button" size="sm" className="mt-3" onClick={requestMermaidRender} disabled={!mermaidSource.isMermaid || persistence.saveState === "loading"}>
                    <HugeiconsIcon icon={WorkflowSquare03Icon} size={14} /> Render supported Mermaid
                  </Button>
                </>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed border-zinc-300 p-3 text-xs text-zinc-500"><HugeiconsIcon icon={CodeIcon} size={16} className="mr-2 inline" /> No source to render yet. Canvas edits remain available.</p>
              )}
              {mermaidRenderMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{mermaidRenderMessage}</p> : null}
            </section> : null}
            {activePanel === "ai" ? <section id="canvas-panel-ai" className="space-y-3" aria-label="AI scene panel">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]"><HugeiconsIcon icon={AiBrain01Icon} size={12} /> AI scene JSON</Badge>
                <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={CommandIcon} size={12} /> bounded schema</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold"><HugeiconsIcon icon={AiBrain01Icon} size={16} className="inline mr-2" /> Structured AI scene objects</h2>
              <p className="mt-1 text-xs text-zinc-600">Paste JSON with elements for rectangle, ellipse, diamond, text, line, or arrow. Invalid JSON fails safely without saving or replacing the scene.</p>
              <p className="mt-3 text-xs text-zinc-500"><HugeiconsIcon icon={CodeIcon} size={14} className="mr-1 inline" /> JSON scene input</p>
              <textarea
                className="mt-3 min-h-24 w-full rounded-lg border border-zinc-300 bg-white p-3 font-mono text-[11px] text-zinc-900"
                aria-label="AI scene JSON input"
                value={aiSceneText}
                onChange={(event) => setAiSceneText(event.target.value)}
                spellCheck={false}
              />
              <Button type="button" size="sm" className="mt-3" onClick={requestAiSceneRender} disabled={persistence.saveState === "loading"}>
                <HugeiconsIcon icon={AiBrain01Icon} size={14} /> Render AI scene JSON
              </Button>
              {aiSceneRenderMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{aiSceneRenderMessage}</p> : null}
            </section> : null}
                </div>
              </div>
            </aside> : null}
            {canRenderEngine ? (
              <Suspense
                fallback={
                  <div
                    className="flex h-full min-h-[560px] items-center justify-center text-sm text-zinc-600"
                    role="status"
                  >
                    <HugeiconsIcon icon={Loading03Icon} size={18} className="mr-2 animate-spin" />{" "}
                    Loading drawing engine…
                  </div>
                }
              >
                <LazyCanvasEngineHost
                  key={persistence.scene?.id ?? "standalone"}
                  mode="edit"
                  height="100%"
                  initialScene={persistence.scene?.scene_json ?? null}
                  activeTool={activeTool}
                  command={command}
                  exportRequest={exportRequest}
                  navigationRequest={navigationRequest}
                  onExportStatusChange={setExportStatus}
                  onSceneChange={(nextScene) => {
                    latestSceneRef.current = nextScene;
                    persistence.scheduleSave(nextScene);
                  }}
                  onSelectionChange={setSelectedElements}
                  onStatusChange={setEngineStatus}
                  collaborators={peerCollaborators}
                  onPointerUpdate={handlePointerUpdate}
                  onZoomChange={setZoomValue}
                  onViewportChange={handleDotGridViewportChange}
                  className="h-full min-h-[560px]"
                />
              </Suspense>
            ) : (
              <div className="flex h-full min-h-[560px] items-center justify-center text-sm text-zinc-600" role="status"><HugeiconsIcon icon={Loading03Icon} size={18} className="mr-2" /> Loading saved canvas scene…</div>
            )}
          </section>

          {persistence.error ? (
            <div className="sr-only" role="status"><HugeiconsIcon icon={AlertDiamondIcon} size={16} className="mr-2 inline" /> {saveLabel(persistence.saveState)}: {persistence.error}</div>
          ) : null}

          {persistence.conflictScene ? (
            <div className="sr-only" role="status"><HugeiconsIcon icon={AlertDiamondIcon} size={16} className="mr-2 inline" /> Server has canvas scene version {persistence.conflictScene.version}; local edits were not overwritten.</div>
          ) : null}

          {evidenceMessage ? <div className="sr-only" role="status">{evidenceMessage}</div> : null}
          {imageIngestionMessage && activePanel !== "starter" ? <div className="sr-only" role="status">{imageIngestionMessage}</div> : null}
          <div className="sr-only">Paste or drop images here. URLs unsupported.</div>
          <div className="sr-only">Shortcut help: <HugeiconsIcon icon={UndoIcon} size={14} className="mr-1 inline" />Ctrl/⌘+Z undo, <HugeiconsIcon icon={RedoIcon} size={14} className="mr-1 inline" />Ctrl/⌘+Shift+Z redo, <HugeiconsIcon icon={Delete02Icon} size={14} className="mr-1 inline" />Delete removes selected objects, <HugeiconsIcon icon={Cursor02Icon} size={14} className="mr-1 inline" />Space/Hand pans the canvas.</div>

          {activePanel === "inspector" || selectedElements.length > 0 ? (
            <CanvasInspector meeting={meeting} saveState={persistence.saveState} version={persistence.scene?.version} error={persistence.error} selectedElements={selectedElements} forceOpen={activePanel === "inspector"} onOpenEvidence={openEvidenceRef} onRegenerateSelected={requestRegenerateSelected} regenerationMessage={regenerationMessage} onAddComment={requestSelectedComment} onAddAnnotation={requestSelectedAnnotation} onVotePriority={requestSelectedVotePriority} />
          ) : null}
        </section>
      </div>

      <Dialog open={isHelpOpen} onOpenChange={setIsHelpOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl border border-zinc-200 outline-none">
          <DialogHeader>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="default" className="font-mono text-[10px]"><HugeiconsIcon icon={HelpCircleIcon} size={12} /> Help Guide</Badge>
              <Badge variant="outline" className="font-mono text-[10px]"><HugeiconsIcon icon={CommandIcon} size={12} /> Keyboard Shortcuts</Badge>
            </div>
            <DialogTitle className="font-heading text-xl font-bold text-zinc-950 flex items-center gap-2">
              <HugeiconsIcon icon={HelpCircleIcon} size={20} className="text-blue-600" />
              Khanect Canvas Keyboard & Navigation Guide
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 mt-1">
              Master the keys and trackpad flows to draw, connect, structure, and organize your system designs efficiently. Press <kbd className="px-1.5 py-0.5 rounded border bg-zinc-50 font-mono text-[10px] text-zinc-700 shadow-sm">?</kbd> at any time to open this guide.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <HugeiconsIcon icon={Cursor02Icon} size={14} className="text-blue-500" />
                  Mouse & Trackpad Navigation
                </h3>
                <ul className="space-y-2 text-xs text-zinc-600">
                  <li className="flex justify-between items-center py-1 border-b border-zinc-100">
                    <span>Pan/Move around board</span>
                    <span className="font-medium text-zinc-800">Spacebar + Drag <span className="text-zinc-400 font-normal">or</span> Two-finger swipe</span>
                  </li>
                  <li className="flex justify-between items-center py-1 border-b border-zinc-100">
                    <span>Zoom In / Out</span>
                    <span className="font-medium text-zinc-800">Pinch trackpad <span className="text-zinc-400 font-normal">or</span> Ctrl + Scroll</span>
                  </li>
                  <li className="flex justify-between items-center py-1 border-b border-zinc-100">
                    <span>Multi-select elements</span>
                    <span className="font-medium text-zinc-800">Shift + Drag bounding box</span>
                  </li>
                  <li className="flex justify-between items-center py-1">
                    <span>Proportional resize</span>
                    <span className="font-medium text-zinc-800">Shift + Drag corner handles</span>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <HugeiconsIcon icon={PaintBoardIcon} size={14} className="text-violet-500" />
                  Drawing Tool Bindings
                </h3>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="flex justify-between items-center p-1.5 rounded-lg bg-zinc-50">
                    <span className="text-zinc-600 flex items-center gap-1">
                      <HugeiconsIcon icon={Cursor01Icon} size={10} /> Select
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-white font-mono text-[9px] font-bold shadow-sm">V</kbd>
                  </div>
                  <div className="flex justify-between items-center p-1.5 rounded-lg bg-zinc-50">
                    <span className="text-zinc-600 flex items-center gap-1">
                      <HugeiconsIcon icon={SquareIcon} size={10} /> Rectangle
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-white font-mono text-[9px] font-bold shadow-sm">2</kbd>
                  </div>
                  <div className="flex justify-between items-center p-1.5 rounded-lg bg-zinc-50">
                    <span className="text-zinc-600 flex items-center gap-1">
                      <HugeiconsIcon icon={DiamondIcon} size={10} /> Diamond
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-white font-mono text-[9px] font-bold shadow-sm">3</kbd>
                  </div>
                  <div className="flex justify-between items-center p-1.5 rounded-lg bg-zinc-50">
                    <span className="text-zinc-600 flex items-center gap-1">
                      <HugeiconsIcon icon={CircleIcon} size={10} /> Ellipse
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-white font-mono text-[9px] font-bold shadow-sm">4</kbd>
                  </div>
                  <div className="flex justify-between items-center p-1.5 rounded-lg bg-zinc-50">
                    <span className="text-zinc-600 flex items-center gap-1">
                      <HugeiconsIcon icon={MinusSignIcon} size={10} /> Line
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-white font-mono text-[9px] font-bold shadow-sm">6</kbd>
                  </div>
                  <div className="flex justify-between items-center p-1.5 rounded-lg bg-zinc-50">
                    <span className="text-zinc-600 flex items-center gap-1">
                      <HugeiconsIcon icon={ArrowRight02Icon} size={10} /> Arrow
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-white font-mono text-[9px] font-bold shadow-sm">7</kbd>
                  </div>
                  <div className="flex justify-between items-center p-1.5 rounded-lg bg-zinc-50">
                    <span className="text-zinc-600 flex items-center gap-1">
                      <HugeiconsIcon icon={TextIcon} size={10} /> Text
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-white font-mono text-[9px] font-bold shadow-sm">8</kbd>
                  </div>
                  <div className="flex justify-between items-center p-1.5 rounded-lg bg-zinc-50">
                    <span className="text-zinc-600 flex items-center gap-1">
                      <HugeiconsIcon icon={PencilEdit01Icon} size={10} /> Draw
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-white font-mono text-[9px] font-bold shadow-sm">P</kbd>
                  </div>
                  <div className="flex justify-between items-center p-1.5 rounded-lg bg-zinc-50">
                    <span className="text-zinc-600 flex items-center gap-1">
                      <HugeiconsIcon icon={EraserIcon} size={10} /> Eraser
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-white font-mono text-[9px] font-bold shadow-sm">E</kbd>
                  </div>
                  <div className="flex justify-between items-center p-1.5 rounded-lg bg-zinc-50">
                    <span className="text-zinc-600 flex items-center gap-1">
                      <HugeiconsIcon icon={Cursor02Icon} size={10} /> Hand
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-white font-mono text-[9px] font-bold shadow-sm">H</kbd>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <HugeiconsIcon icon={CommandIcon} size={14} className="text-sky-500" />
                  Editor Commands
                </h3>
                <ul className="space-y-2 text-xs text-zinc-600">
                  <li className="flex justify-between items-center py-1 border-b border-zinc-100">
                    <span>Undo last change</span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-zinc-50 font-mono text-[10px] shadow-sm">Ctrl/⌘ + Z</kbd>
                  </li>
                  <li className="flex justify-between items-center py-1 border-b border-zinc-100">
                    <span>Redo change</span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-zinc-50 font-mono text-[10px] shadow-sm">Ctrl/⌘ + Shift + Z</kbd>
                  </li>
                  <li className="flex justify-between items-center py-1 border-b border-zinc-100">
                    <span>Delete selected objects</span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-zinc-50 font-mono text-[10px] shadow-sm">Delete / Backspace</kbd>
                  </li>
                  <li className="flex justify-between items-center py-1 border-b border-zinc-100">
                    <span>Copy selected items</span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-zinc-50 font-mono text-[10px] shadow-sm">Ctrl/⌘ + C</kbd>
                  </li>
                  <li className="flex justify-between items-center py-1">
                    <span>Paste copied items</span>
                    <kbd className="px-1.5 py-0.5 rounded border bg-zinc-50 font-mono text-[10px] shadow-sm">Ctrl/⌘ + V</kbd>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-zinc-100 bg-zinc-50/50 p-3 text-[11px] leading-relaxed text-zinc-600">
                <span className="font-semibold text-zinc-950 block mb-1 flex items-center gap-1.5">
                  <HugeiconsIcon icon={AiBrain03Icon} size={12} className="text-blue-500" />
                  Drawing Productivity Tip
                </span>
                Press any of the single-key bindings to switch your tool on the fly without breaking your design momentum. Use <kbd className="px-1 rounded bg-zinc-100 text-zinc-800 border">Spacebar</kbd> dynamically to toggle pan navigation at any time.
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
