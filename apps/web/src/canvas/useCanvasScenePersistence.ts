import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  getMeetingCanvasScene,
  updateCanvasScene,
  type CanvasScene,
  type CanvasSceneJson,
  type CanvasSceneSourceType,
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sceneHasSource(sceneJson: CanvasSceneJson, source: "aiScene" | "mermaid"): boolean {
  const khanect = sceneJson.khanect;
  return isRecord(khanect) && isRecord(khanect[source]);
}

export function sourcePayloadForCanvasSave(scene: CanvasScene | null, nextScene: CanvasSceneJson): { source_type: CanvasSceneSourceType; source_text: string } {
  if (scene?.source_type === "mermaid" || sceneHasSource(nextScene, "mermaid")) {
    return { source_type: "mermaid", source_text: scene?.source_text ?? "" };
  }
  if (scene?.source_type === "ai_scene" || sceneHasSource(nextScene, "aiScene")) {
    return { source_type: "ai_scene", source_text: scene?.source_type === "ai_scene" ? scene.source_text : "" };
  }
  if (scene?.source_type === "artifact") {
    return { source_type: "artifact", source_text: scene.source_text ?? "" };
  }
  return { source_type: "manual", source_text: "" };
}

const BACKUP_KEY_PREFIX = "khanect_canvas_backup_";

type CanvasBackup = {
  scene_json: CanvasSceneJson;
  version: number;
  timestamp: number;
  offline_dirty: boolean;
};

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

        // Offline recovery check
        let activeScene = loadedScene;
        try {
          const backupStr = localStorage.getItem(`${BACKUP_KEY_PREFIX}${meetingId}`);
          if (backupStr) {
            const backup = JSON.parse(backupStr) as CanvasBackup;
            if (backup.offline_dirty && backup.version >= loadedScene.version) {
              activeScene = {
                ...loadedScene,
                scene_json: backup.scene_json,
                version: backup.version,
              };
              setConflictScene(loadedScene);
              setSaveState("conflict");
              setError("We found unsaved offline changes on this device. You can review or sync them.");
              sceneIdRef.current = loadedScene.id;
              versionRef.current = backup.version;
              setScene(activeScene);
              return;
            }
          }
        } catch (e) {
          console.warn("Failed to check canvas backup", e);
        }

        sceneIdRef.current = loadedScene.id;
        versionRef.current = loadedScene.version;
        setScene(loadedScene);
        setSaveState("saved");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;

        // Fallback to local backup if connection fails
        try {
          const backupStr = localStorage.getItem(`${BACKUP_KEY_PREFIX}${meetingId}`);
          if (backupStr) {
            const backup = JSON.parse(backupStr) as CanvasBackup;
            const fallbackScene: CanvasScene = {
              id: `offline-scene-${meetingId}`,
              workspace: "offline",
              meeting: meetingId,
              artifact: null,
              source_type: "manual",
              source_text: "",
              scene_json: backup.scene_json,
              version: backup.version,
              status: "ready",
              last_error: "",
              created_at: new Date(backup.timestamp).toISOString(),
              updated_at: new Date(backup.timestamp).toISOString(),
            };
            sceneIdRef.current = fallbackScene.id;
            versionRef.current = backup.version;
            setScene(fallbackScene);
            setSaveState("failed");
            setError("Server connection offline. Displaying local backup.");
            return;
          }
        } catch (e) {
          console.warn("Failed to load fallback canvas backup", e);
        }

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
      const sourcePayload = sourcePayloadForCanvasSave(scene, currentScene);
      const updated = await updateCanvasScene(sceneId, {
        version,
        scene_json: currentScene,
        ...sourcePayload,
      });
      sceneIdRef.current = updated.id;
      versionRef.current = updated.version;
      pendingSceneRef.current = null;
      setScene(updated);
      setSaveState("saved");

      // Mark backup as clean/synced
      if (meetingId) {
        try {
          localStorage.setItem(
            `${BACKUP_KEY_PREFIX}${meetingId}`,
            JSON.stringify({
              scene_json: updated.scene_json,
              version: updated.version,
              timestamp: Date.now(),
              offline_dirty: false,
            })
          );
        } catch (e) {
          console.warn("Failed to update canvas backup", e);
        }
      }
    } catch (saveError: unknown) {
      if (saveError instanceof ApiError && saveError.status === 409 && isConflictBody(saveError.body) && saveError.body.scene) {
        setConflictScene(saveError.body.scene);
        versionRef.current = saveError.body.scene.version;
        setSaveState("conflict");
        setError(saveError.message);
        return;
      }
      setSaveState("failed");
      setError("Offline Backup Saved: " + errorMessage(saveError));
    }
  }, [scene, meetingId]);

  const scheduleSave = useCallback(
    (nextScene: CanvasSceneJson) => {
      if (!meetingId || !sceneIdRef.current || versionRef.current === null) return;
      pendingSceneRef.current = nextScene;
      setSaveState("saving");

      // Write dirty backup immediately
      try {
        localStorage.setItem(
          `${BACKUP_KEY_PREFIX}${meetingId}`,
          JSON.stringify({
            scene_json: nextScene,
            version: versionRef.current,
            timestamp: Date.now(),
            offline_dirty: true,
          })
        );
      } catch (e) {
        console.warn("Failed to write canvas backup", e);
      }

      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(() => {
        void saveNow();
      }, SAVE_DEBOUNCE_MS);
    },
    [meetingId, saveNow],
  );

  return { scene, saveState, error, conflictScene, scheduleSave };
}
