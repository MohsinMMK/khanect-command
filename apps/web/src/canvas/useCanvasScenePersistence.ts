import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  getMeetingCanvasScene,
  updateCanvasScene,
  type CanvasScene,
  type CanvasSceneJson,
} from "../api";
import type { CanvasPersistenceState, CanvasSaveState } from "./canvasTypes";

const SAVE_DEBOUNCE_MS = 700;

type ConflictBody = {
  scene?: CanvasScene;
};

function isConflictBody(value: unknown): value is ConflictBody {
  return Boolean(value && typeof value === "object" && "scene" in value);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useCanvasScenePersistence(meetingId?: string): CanvasPersistenceState {
  const [scene, setScene] = useState<CanvasScene | null>(null);
  const [saveState, setSaveState] = useState<CanvasSaveState>(meetingId ? "loading" : "idle");
  const [error, setError] = useState("");
  const [conflictScene, setConflictScene] = useState<CanvasScene | null>(null);
  const sceneIdRef = useRef<string | null>(null);
  const versionRef = useRef<number | null>(null);
  const debounceRef = useRef<number | null>(null);
  const pendingSceneRef = useRef<CanvasSceneJson | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    pendingSceneRef.current = null;
    setConflictScene(null);
    setError("");

    if (!meetingId) {
      sceneIdRef.current = null;
      versionRef.current = null;
      setScene(null);
      setSaveState("idle");
      return () => {
        cancelled = true;
      };
    }

    setSaveState("loading");
    getMeetingCanvasScene(meetingId)
      .then((loadedScene) => {
        if (cancelled) return;
        sceneIdRef.current = loadedScene.id;
        versionRef.current = loadedScene.version;
        setScene(loadedScene);
        setSaveState("saved");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setSaveState("failed");
        setError(errorMessage(loadError));
      });

    return () => {
      cancelled = true;
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [meetingId]);

  const saveNow = useCallback(async () => {
    const currentScene = pendingSceneRef.current;
    const sceneId = sceneIdRef.current;
    const version = versionRef.current;
    if (!currentScene || !sceneId || version === null) return;

    setSaveState("saving");
    setError("");
    setConflictScene(null);

    try {
      const sourceType = scene?.source_type === "mermaid" ? "mermaid" : "manual";
      const sourceText = sourceType === "mermaid" ? scene?.source_text ?? "" : "";
      const updated = await updateCanvasScene(sceneId, {
        version,
        scene_json: currentScene,
        source_type: sourceType,
        source_text: sourceText,
      });
      sceneIdRef.current = updated.id;
      versionRef.current = updated.version;
      pendingSceneRef.current = null;
      setScene(updated);
      setSaveState("saved");
    } catch (saveError: unknown) {
      if (saveError instanceof ApiError && saveError.status === 409 && isConflictBody(saveError.body) && saveError.body.scene) {
        setConflictScene(saveError.body.scene);
        versionRef.current = saveError.body.scene.version;
        setSaveState("conflict");
        setError(saveError.message);
        return;
      }
      setSaveState("failed");
      setError(errorMessage(saveError));
    }
  }, [scene?.source_text, scene?.source_type]);

  const scheduleSave = useCallback(
    (nextScene: CanvasSceneJson) => {
      if (!meetingId || !sceneIdRef.current || versionRef.current === null) return;
      pendingSceneRef.current = nextScene;
      setSaveState("saving");
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(() => {
        void saveNow();
      }, SAVE_DEBOUNCE_MS);
    },
    [meetingId, saveNow],
  );

  return { scene, saveState, error, conflictScene, scheduleSave };
}
