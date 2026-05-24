# File I/O Audit — Khanect Command Django Backend

**Date:** 2026-05-24
**Confidence:** HIGH
**Scope:** `apps/api/` (all `.py` files)

---

## Executive Summary

- **No Django `models.FileField` or `models.ImageField` used anywhere.** The only `FileField` is a DRF `serializers.FileField` in `AudioChunkSerializer` (write-only, for upload body).
- **No `MEDIA_URL` configured.** `MEDIA_ROOT` is set but only used as a filesystem path, never served through Django's static/media URL machinery.
- **No `DEFAULT_FILE_STORAGE` or `STORAGES` configured.** Django defaults apply, but no model uses Django's storage-backed file fields.
- **`FileSystemStorage` is imported and used explicitly** in one function: `store_audio_file()` in `services.py`.
- **Most file I/O is direct filesystem access** using `pathlib.Path`, `open()`, `os.replace()`, and `os.unlink()`.
- **GeneratedArtifact has a `file_path` CharField** (not a FileField) — paths are stored as strings and served via `FileResponse`.

---

## 1. Django Storage API Usage

### 1.1 `store_audio_file()` — Hybrid (Storage API + Direct)

**File:** `apps/api/core/services.py` (lines 569–596)
```python
def store_audio_file(*, workspace, meeting, file_obj, start_ms=0, end_ms=0) -> AudioChunk:
    relative_path = f"audio_chunks/{workspace.id}/{meeting.id}/{uuid.uuid4()}{extension}"
    media_root = Path(settings.MEDIA_ROOT)
    storage = FileSystemStorage(location=media_root)
    saved_path = storage.save(relative_path, file_obj)         # ← Django Storage API
    absolute_path = str((media_root / saved_path).resolve())   # ← Direct resolution
    try:
        return AudioChunk.objects.create(
            storage_path=absolute_path,                         # ← Stored as absolute string, NOT a FileField
            ...
        )
    except Exception:
        Path(absolute_path).unlink(missing_ok=True)             # ← Direct cleanup
        raise
```

**Category:** HYBRID. Uses `FileSystemStorage.save()` for the write, but resolves to absolute path and stores as plain string. Cleanup uses direct `Path.unlink()`.

### 1.2 Import of `FileSystemStorage`

**File:** `apps/api/core/services.py` (line 11)
```python
from django.core.files.storage import FileSystemStorage
```

Only used in `store_audio_file()` (line 577). No other usage anywhere in codebase.

---

## 2. Direct Filesystem Access — All Call Sites

### 2.1 Audio Upload: Cleanup on Failure

**File:** `apps/api/core/views.py` (lines 754–758)
```python
if chunk is not None and chunk.storage_path:
    try:
        Path(chunk.storage_path).unlink(missing_ok=True)
    except OSError:
        pass
```
**Context:** `AudioChunkViewSet.create()` — if `store_audio_file()` succeeds but `request_audio_transcription()` or `finalize_idempotency()` fails, manually deletes the written file.

**Category:** DIRECT.

### 2.2 Artifact PPTX Download

**File:** `apps/api/core/views.py` (lines 841–856)
```python
media_root = settings.MEDIA_ROOT.resolve()
target = Path(artifact.file_path)
if not target.is_absolute():
    target = media_root / target
target = target.resolve()
try:
    target.relative_to(media_root)          # ← Path traversal guard
except ValueError:
    raise Http404(...)
if not target.exists() or not target.is_file():
    raise Http404(...)
return FileResponse(
    open(target, "rb"),                     # ← Direct open()
    as_attachment=True,
    filename=filename,
    content_type="...pptx...",
)
```
**Context:** `GeneratedArtifactViewSet.download()` — serves PPTX files. Path validation via `relative_to()` prevents directory traversal. File opened directly with `open()`.

**Category:** DIRECT.

### 2.3 PPTX Generation — Write to Filesystem

**File:** `apps/api/core/artifacts.py` (lines 189–224)
```python
def build_pptx_file(artifact, outline) -> str:
    relative_dir = Path("artifacts") / str(artifact.workspace_id) / str(artifact.meeting_id)
    output_dir = settings.MEDIA_ROOT / relative_dir
    output_dir.mkdir(parents=True, exist_ok=True)                 # ← Direct dir creation
    final_relative = relative_dir / f"{artifact.id}.pptx"
    final_path = settings.MEDIA_ROOT / final_relative
    tmp_path = final_path.with_suffix(".tmp")
    ...
    prs.save(tmp_path)                                            # ← python-pptx writes to filesystem
    os.replace(tmp_path, final_path)                              # ← Atomic replace
    return final_relative.as_posix()
```
**Context:** Called by `generate_artifact_content()` (line 228). PPTX generated in Celery task `generate_artifact` in `tasks.py` (line 1045).

**Category:** DIRECT. Uses `prs.save()` (third-party library writes to file), `os.replace()` for atomicity.

### 2.4 `generate_artifact_content()` — Sets `artifact.file_path`

**File:** `apps/api/core/artifacts.py` (lines 227–242)
```python
if artifact.kind == GeneratedArtifact.Kind.PPTX:
    outline = build_pptx_outline(artifact)
    file_path = build_pptx_file(artifact, outline)
    artifact.file_path = file_path        # ← String assignment, NOT a FileField
```
No filesystem access here itself — delegates to `build_pptx_file()`. But `file_path` is set directly as attribute.

### 2.5 `FasterWhisperProvider.transcribe_chunk()` — Reads Audio File

**File:** `apps/api/core/providers.py` (lines 56–94)
```python
def transcribe_chunk(self, storage_path: str) -> ProviderResult:
    ...
    model = WhisperModel(...)
    segments, info = model.transcribe(storage_path, ...)   # ← faster-whisper reads file from path
```
**Context:** Called by `transcribe_audio_chunk` Celery task in `tasks.py` (line 162). `storage_path` is the absolute path string from `AudioChunk.storage_path`.

**Category:** DIRECT. Third-party library (`faster-whisper`) reads directly from the filesystem path.

### 2.6 Media Retention Command — Reads and Deletes Files

**File:** `apps/api/core/management/commands/media_retention.py` (lines 34–84)
```python
media_root = Path(settings.MEDIA_ROOT).resolve()
...
chunks = AudioChunk.objects.filter(created_at__lt=cutoff).exclude(storage_path="")...
for chunk in chunks:
    path = Path(chunk.storage_path)            # ← Path from DB string
    resolved_path = path.resolve()
    resolved_path.relative_to(media_root)      # ← Traversal guard
    if not resolved_path.exists():
        skip
    if dry_run: continue
    resolved_path.unlink()                     # ← Direct delete
    chunk.storage_path = ""                    # ← Nullify DB reference
    chunk.save(...)
```

**Category:** DIRECT.

### 2.7 Test Files — Direct Filesystem Access

| File | Line(s) | What |
|------|---------|------|
| `tests/test_media_retention.py` | 39 | `path.write_bytes(b"RIFF test audio")` — creates test audio file |
| `tests/test_idempotency_coverage.py` | 96, 164 | `Path(settings.MEDIA_ROOT).rglob("*")` — globs media root for assertions |
| `tests/test_audio_transcription.py` | 48 | `Path(chunk.storage_path).exists()` — asserts file exists |
| `tests/test_celery_queue_dead_letter.py` | 122, 182 | `storage_path="audio/chunk.wav"` — test string paths |
| `tests/test_prd_gap_completion.py` | 156 | `Path(tempfile.gettempdir() / ... / artifact.file_path).exists()` — test assertion |

**Category:** DIRECT (test code only — not production impact).

### 2.8 Network I/O (reads, not filesystem)

**File:** `apps/api/core/llm.py` (line 87)
```python
body = response.read().decode("utf-8")   # ← urllib response read
```

**File:** `apps/api/core/search.py` (line 66)
```python
body = response.read()                    # ← urllib response read
```

**Not filesystem I/O** — HTTP response body reads. Listed here for completeness per the `file.read` grep pattern.

---

## 3. Model Analysis

### 3.1 `AudioChunk` Model

**File:** `apps/api/core/models.py` (lines 106–114)
```python
class AudioChunk(TimestampedModel):
    storage_path = models.CharField(max_length=500)   # ← Plain string, NOT FileField
```

**No `FileField` or `ImageField` used.** `storage_path` stores an absolute filesystem path as a string. All read/write is done manually outside Django's storage layer.

### 3.2 `GeneratedArtifact` Model

**File:** `apps/api/core/models.py` (lines 117–130)
```python
class GeneratedArtifact(TimestampedModel):
    file_path = models.CharField(max_length=500, blank=True)   # ← Plain string, NOT FileField
```

Same pattern — path stored as string.

### 3.3 `UploadedContext` Model

**File:** `apps/api/core/models.py` (lines 85–93)
```python
class UploadedContext(TimestampedModel):
    content = models.TextField(blank=True)   # ← Inline text, no file upload
```

Context is ingested as text content in the request body, not as a file upload.

---

## 4. Settings Analysis

### 4.1 `MEDIA_ROOT`

**File:** `apps/api/config/settings.py` (line 216)
```python
MEDIA_ROOT = Path(os.getenv("DJANGO_MEDIA_ROOT", BASE_DIR / "media"))
```

### 4.2 `MEDIA_URL`

**Not set.** No `MEDIA_URL` in settings.py. Media files are never served through Django's URL dispatcher. PPTX downloads use a dedicated DRF `@action(detail=True, methods=["get"])` endpoint with `FileResponse`.

### 4.3 `DEFAULT_FILE_STORAGE` / `STORAGES`

**Not configured.** Django defaults apply, but no model uses storage-backed file fields.

### 4.4 Media Retention Settings

**File:** `apps/api/config/settings.py` (lines 162–165)
```python
MEDIA_RETENTION_DAYS = max(1, env_int("MEDIA_RETENTION_DAYS", 30))
MEDIA_RETENTION_DRY_RUN = env_bool("MEDIA_RETENTION_DRY_RUN", True)
MEDIA_RETENTION_BATCH_SIZE = max(1, env_int("MEDIA_RETENTION_BATCH_SIZE", 100))
MEDIA_RETENTION_INCLUDE_ACTIVE = env_bool("MEDIA_RETENTION_INCLUDE_ACTIVE", False)
```

---

## 5. Upload Flow Summary

```
Client POST /api/chunks/ (multipart with "file" field)
    │
    ▼
AudioChunkSerializer (serializers.FileField, write_only)
    │
    ▼
AudioChunkViewSet.create() [views.py:724]
    │ validates file size, meeting status
    ▼
store_audio_file() [services.py:569]
    │ FileSystemStorage.save() → writes to MEDIA_ROOT/audio_chunks/{ws}/{meeting}/{uuid}.ext
    │ Returns AudioChunk with absolute storage_path
    ▼
request_audio_transcription() [services.py:600]
    │ Creates JobRun, enqueues Celery task
    ▼
ON FAILURE: Path(chunk.storage_path).unlink() [views.py:756]
    │
    ▼
Celery: transcribe_audio_chunk task [tasks.py:152]
    │ FasterWhisperProvider.transcribe_chunk(storage_path)
    │ faster_whisper reads file from path
    │ Transcript segments persisted to DB
    ▼
Media retention: media_retention command [media_retention.py]
    │ Path.unlink() old files, sets storage_path=""
```

---

## 6. Artifact Download Flow Summary

```
Client GET /api/artifacts/{id}/download/
    │
    ▼
GeneratedArtifactViewSet.download() [views.py:831]
    │ Resolves artifact.file_path relative to MEDIA_ROOT
    │ Path traversal guard: target.relative_to(media_root)
    │ Returns FileResponse(open(target, "rb"))
    ▼
PPTX File → Direct open() + FileResponse (streaming)
No Django media URL serving involved.
```

---

## 7. Risk Assessment

| Risk | Severity | Notes |
|------|----------|-------|
| **Path traversal in download** | LOW | `relative_to()` guard prevents escape from MEDIA_ROOT. |
| **Path traversal in transcription** | LOW | Path comes from DB `storage_path`, set by trusted code. |
| **Symlink attacks** | LOW-MED | `resolve()` follows symlinks — could escape if an attacker creates a symlink in MEDIA_ROOT. Mitigated by media retention path validation. |
| **No MEDIA_URL** | INFO | PPTX files not browseable; no accidental exposure risk. |
| **Concurrent deletion** | LOW | Media retention could delete a file while download is in progress. `FileResponse` opens file before streaming, so in-flight downloads complete. |
| **Disk space (PPTX)** | LOW | PPTX writes use atomic `os.replace()`. No tmp cleanup on crash — tmp files could accumulate. |
| **Disk space (audio)** | MEDIUM | Audio chunks written but only cleaned by retention command (default: 30-day retention, dry-run by default). |
| **atomic writes** | GOOD | PPTX uses `os.replace()` (atomic on POSIX). Audio uses `FileSystemStorage.save()` (atomic per Django). |

---

## 8. Complete Call Site Index

| # | File | Line(s) | Operation | Category |
|---|------|---------|-----------|----------|
| 1 | `core/services.py` | 576-577 | `FileSystemStorage(location=media_root)` + `.save()` | STORAGE API |
| 2 | `core/services.py` | 578 | `media_root / saved_path` resolve to absolute | DIRECT |
| 3 | `core/services.py` | 586-589 | `Path(absolute_path).unlink()` on exception | DIRECT |
| 4 | `core/views.py` | 756 | `Path(chunk.storage_path).unlink()` on upload failure | DIRECT |
| 5 | `core/views.py` | 841-844 | `settings.MEDIA_ROOT.resolve()`, path resolution | DIRECT |
| 6 | `core/views.py` | 849 | `target.relative_to(media_root)` path guard | DIRECT |
| 7 | `core/views.py` | 854 | `open(target, "rb")` for FileResponse | DIRECT |
| 8 | `core/artifacts.py` | 194 | `settings.MEDIA_ROOT / relative_dir` path construction | DIRECT |
| 9 | `core/artifacts.py` | 195 | `output_dir.mkdir(parents=True)` | DIRECT |
| 10 | `core/artifacts.py` | 197 | `settings.MEDIA_ROOT / final_relative` | DIRECT |
| 11 | `core/artifacts.py` | 221 | `prs.save(tmp_path)` — python-pptx writes file | DIRECT (3rd party) |
| 12 | `core/artifacts.py` | 222 | `os.replace(tmp_path, final_path)` | DIRECT |
| 13 | `core/providers.py` | 66 | `model.transcribe(storage_path)` — faster-whisper reads file | DIRECT (3rd party) |
| 14 | `core/management/commands/media_retention.py` | 34 | `Path(settings.MEDIA_ROOT).resolve()` | DIRECT |
| 15 | `core/management/commands/media_retention.py` | 57 | `Path(chunk.storage_path)` from DB | DIRECT |
| 16 | `core/management/commands/media_retention.py` | 59 | `resolved_path.relative_to(media_root)` guard | DIRECT |
| 17 | `core/management/commands/media_retention.py` | 63,74 | `resolved_path.exists()`, `.unlink()` | DIRECT |
| 18 | `core/serializers.py` | 113 | `serializers.FileField(write_only=True)` | DRF (API surface only, no storage) |
| 19 | `config/settings.py` | 216 | `MEDIA_ROOT = Path(...)` | CONFIG |

---

## 9. Conclusion

The codebase uses a **hybrid approach** — Django's `FileSystemStorage` for the audio upload write path, but then stores resolved absolute paths as plain strings in `CharField` columns. All subsequent reads, downloads, and cleanup use direct filesystem access via `pathlib.Path` and `open()`. There are **zero Django `FileField`/`ImageField` model fields**. This pattern works but bypasses Django's storage abstraction, making it harder to switch to S3 or other backends later.
