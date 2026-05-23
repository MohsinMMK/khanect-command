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

/** Maximum number of retries for transient (non-409) failures. */
const MAX_RETRIES = 3;

/** Base delay in ms for exponential backoff (1s, 2s, 4s). */
const BASE_RETRY_DELAY_MS = 1000;

/**
 * FNV-1a hash – fast, non-cryptographic hash used to detect duplicate scene
 * payloads so we can skip redundant save RPCs.
 */
function fnv1aHash(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = (hash * 0x01000193) >>> 0;
  }
  return hash;
}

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

/** Returns true if the error is a transient failure worth retrying (not a 409 conflict). */
function isTransientError(err: unknown): boolean {
  if (err instanceof ApiError) {
    // 409 = conflict – must be resolved by the user, not retried.
    // 4xx errors are business-logic errors; only retry 5xx or network-level.
    return err.status >= 500;
  }
  // Network errors (TypeError: Failed to fetch, etc.) are transient.
  return true;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

  /** Guard: true while a save RPC is in-flight (prevents concurrent saves). */
  const saveInflightRef = useRef(false);

  /** Hash of the last successfully-saved scene JSON (for dedup). */
  const lastSavedHashRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    pendingSceneRef.current = null;
    saveInflightRef.current = false;
    lastSavedHashRef.current = null;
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
        // Seed the dedup hash with the loaded scene so we don't re-save identical content.
        lastSavedHashRef.current = fnv1aHash(JSON.stringify(loadedScene.scene_json));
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
    // ── Save-in-flight guard ──
    // If a save is already running, bail out. The current save loop will
    // pick up the latest pendingSceneRef when it finishes.
    if (saveInflightRef.current) return;

    const currentScene = pendingSceneRef.current;
    const sceneId = sceneIdRef.current;
    const version = versionRef.current;
    if (!currentScene || !sceneId || version === null) return;

    saveInflightRef.current = true;
    setSaveState("saving");
    setError("");
    setConflictScene(null);

    // Generate a per-save idempotency key so the backend can de-duplicate
    // retries of the exact same mutation.
    const idempotencyKey = crypto.randomUUID();

    let attempt = 0;
    let lastError: unknown = null;

    while (attempt <= MAX_RETRIES) {
      try {
        const sourcePayload = sourcePayloadForCanvasSave(scene, currentScene);
        const updated = await updateCanvasScene(sceneId, {
          version,
          scene_json: currentScene,
          idempotency_key: idempotencyKey,
          ...sourcePayload,
        });
        sceneIdRef.current = updated.id;
        versionRef.current = updated.version;
        lastSavedHashRef.current = fnv1aHash(JSON.stringify(updated.scene_json));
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

        // Success – clear the pending ref only if it still points to the scene
        // we just saved. If scheduleSave was called during the flight, it will
        // hold a *newer* scene object, which we must NOT clear.
        if (pendingSceneRef.current === currentScene) {
          pendingSceneRef.current = null;
        }

        lastError = null;
        break; // success – exit retry loop
      } catch (saveError: unknown) {
        // ── 409 Conflict: surface immediately, do NOT retry ──
        if (saveError instanceof ApiError && saveError.status === 409 && isConflictBody(saveError.body) && saveError.body.scene) {
          setConflictScene(saveError.body.scene);
          versionRef.current = saveError.body.scene.version;
          setSaveState("conflict");
          setError(saveError.message);
          saveInflightRef.current = false;
          return; // exit entirely – user must resolve
        }

        lastError = saveError;

        // Only retry transient errors (5xx / network failures).
        if (!isTransientError(saveError) || attempt >= MAX_RETRIES) {
          break; // non-retryable or exhausted retries
        }

        // Exponential backoff: 1s → 2s → 4s
        const delayMs = BASE_RETRY_DELAY_MS * Math.pow(2, attempt);
        await sleep(delayMs);
        attempt++;
      }
    }

    // All retries exhausted or non-retryable failure
    if (lastError !== null) {
      setSaveState("failed");
      setError("Offline Backup Saved: " + errorMessage(lastError));
    }

    saveInflightRef.current = false;

    // ── FIFO drain: if a newer scene arrived while we were saving, trigger
    //    another save cycle so no mutation is lost. ──
    if (pendingSceneRef.current !== null && pendingSceneRef.current !== currentScene) {
      // Use setTimeout(0) to avoid deep recursion and give React a chance to
      // flush state updates between save cycles.
      setTimeout(() => {
        void saveNow();
      }, 0);
    }
  }, [scene, meetingId]);

  const scheduleSave = useCallback(
    (nextScene: CanvasSceneJson) => {
      if (!meetingId || !sceneIdRef.current || versionRef.current === null) return;

      // ── Scene hash deduplication ──
      // Skip the save entirely if the scene JSON hasn't changed since the
      // last successful save (or initial load).
      const nextHash = fnv1aHash(JSON.stringify(nextScene));
      if (lastSavedHashRef.current !== null && nextHash === lastSavedHashRef.current) {
        return; // identical content – nothing to save
      }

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
