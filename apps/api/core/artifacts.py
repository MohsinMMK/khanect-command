"""Deterministic artifact generators used before full AI integration."""
from __future__ import annotations

import os
from pathlib import Path

from django.conf import settings

from .models import CanvasScene, GeneratedArtifact, TranscriptSegment


def build_mermaid(artifact: GeneratedArtifact) -> dict:
    return {
        "diagram": "flowchart TD\n  A[Meeting] --> B[Decisions]\n  A --> C[Actions]\n  A --> D[Artifacts]",
    }


def build_chart(artifact: GeneratedArtifact) -> dict:
    count = TranscriptSegment.objects.filter(meeting=artifact.meeting).count()
    return {"type": "bar", "data": [{"name": "Transcript segments", "value": count}]}


def build_pptx_outline(artifact: GeneratedArtifact) -> dict:
    segments = _recent_segments(artifact, limit=5)
    return {
        "slides": [
            {"title": artifact.meeting.title, "bullets": ["Meeting summary", "Decisions", "Actions"]},
            {"title": "Recent context", "bullets": [segment.text[:120] for segment in segments]},
        ]
    }


def _recent_segments(artifact: GeneratedArtifact, limit: int = 5) -> list[TranscriptSegment]:
    return list(TranscriptSegment.objects.filter(meeting=artifact.meeting).order_by("-created_at")[:limit])[::-1]


def _evidence_ref(segment: TranscriptSegment) -> dict:
    snippet = segment.text.strip()[:180]
    return {
        "type": "transcript_segment",
        "id": str(segment.id),
        "meetingId": str(segment.meeting_id),
        "label": segment.speaker or "Transcript segment",
        "snippet": snippet,
        "startMs": segment.start_ms,
        "endMs": segment.end_ms,
        "createdAt": segment.created_at.isoformat(),
        "status": "linked",
    }


def _base_element(element_id: str, element_type: str, x: int, y: int, width: int, height: int, *, background: str = "#f8fafc", source_segment: str | None = None, evidence_refs: list[dict] | None = None) -> dict:
    khanect = {"source": "canvas_artifact", "sourceSegment": source_segment}
    if evidence_refs:
        khanect["evidenceRefs"] = evidence_refs
    return {
        "id": element_id,
        "type": element_type,
        "x": x,
        "y": y,
        "width": width,
        "height": height,
        "angle": 0,
        "strokeColor": "#1f2937",
        "backgroundColor": background,
        "fillStyle": "solid",
        "strokeWidth": 2,
        "strokeStyle": "solid",
        "roughness": 1,
        "opacity": 100,
        "groupIds": [],
        "frameId": None,
        "roundness": {"type": 3} if element_type == "rectangle" else None,
        "seed": 2000,
        "version": 1,
        "versionNonce": 2000,
        "isDeleted": False,
        "boundElements": None,
        "updated": 1,
        "link": None,
        "locked": False,
        "customData": {"khanect": khanect},
    }


def _canvas_element(element_id: str, x: int, y: int, text: str, *, width: int = 220, height: int = 72, source_segment: str | None = None, evidence_refs: list[dict] | None = None) -> list[dict]:
    return [
        _base_element(element_id, "rectangle", x, y, width, height, source_segment=source_segment, evidence_refs=evidence_refs),
        {
            **_base_element(f"{element_id}-label", "text", x + 12, y + 18, max(40, width - 24), 36, background="transparent", source_segment=source_segment, evidence_refs=evidence_refs),
            "text": text[:220],
            "originalText": text[:220],
            "fontSize": 18,
            "fontFamily": 1,
            "textAlign": "center",
            "verticalAlign": "middle",
            "baseline": 23,
            "containerId": None,
            "strokeWidth": 1,
        },
    ]


def _canvas_connector(element_id: str, x: int, y: int, width: int = 90) -> dict:
    return {
        "id": element_id,
        "type": "arrow",
        "x": x,
        "y": y,
        "width": width,
        "height": 0,
        "angle": 0,
        "strokeColor": "#2563eb",
        "backgroundColor": "transparent",
        "fillStyle": "solid",
        "strokeWidth": 2,
        "strokeStyle": "solid",
        "roughness": 1,
        "opacity": 100,
        "groupIds": [],
        "frameId": None,
        "roundness": None,
        "seed": 2000,
        "version": 1,
        "versionNonce": 2000,
        "isDeleted": False,
        "boundElements": None,
        "updated": 1,
        "link": None,
        "locked": False,
        "points": [[0, 0], [width, 0]],
        "startBinding": None,
        "endBinding": None,
        "startArrowhead": None,
        "endArrowhead": "arrow",
        "customData": {"khanect": {"source": "canvas_artifact"}},
    }


def build_canvas_scene_artifact(artifact: GeneratedArtifact) -> dict:
    segments = _recent_segments(artifact, limit=5)
    labels = [segment.text.strip()[:120] for segment in segments if segment.text.strip()]
    if not labels:
        labels = [artifact.meeting.title, "No transcript captured yet", "Add context and regenerate later"]
    elements = []
    evidence_refs = [_evidence_ref(segment) for segment in segments]
    evidence_index = {f"transcript_segment:{ref['id']}": ref for ref in evidence_refs}
    generated_object_ids = []
    x = 120
    for index, label in enumerate(labels[:5]):
        segment_ref = evidence_refs[index] if index < len(evidence_refs) else None
        segment_id = str(segments[index].id) if index < len(segments) else None
        object_id = f"khanect-canvas-artifact-{artifact.id}-{index + 1}"
        generated_object_ids.extend([object_id, f"{object_id}-label"])
        elements.extend(_canvas_element(object_id, x, 140, label, source_segment=segment_id, evidence_refs=[segment_ref] if segment_ref else None))
        if index < min(len(labels), 5) - 1:
            elements.append(_canvas_connector(f"khanect-canvas-artifact-{artifact.id}-arrow-{index + 1}", x + 240, 176))
        x += 340
    scene_json = {
        "type": "excalidraw",
        "version": 2,
        "source": "https://khanect.local/canvas/artifact-job",
        "elements": elements,
        "appState": {"viewBackgroundColor": "#ffffff", "gridModeEnabled": True},
        "files": {},
        "khanect": {
            "canvasArtifact": {
                "artifactId": str(artifact.id),
                "title": artifact.title,
                "boundedContextSegments": [str(segment.id) for segment in segments],
            },
            "evidence": {
                "version": 1,
                "refs": evidence_index,
                "generatedObjectIds": generated_object_ids,
            },
        },
    }
    scene = CanvasScene.objects.create(
        workspace=artifact.workspace,
        meeting=artifact.meeting,
        artifact=artifact,
        source_type=CanvasScene.SourceType.ARTIFACT,
        source_text=artifact.title,
        scene_json=scene_json,
    )
    return {"canvas_scene_id": str(scene.id), "scene_json": scene_json, "bounded_context_segments": [str(segment.id) for segment in segments]}


def build_pptx_file(artifact: GeneratedArtifact, outline: dict) -> str:
    from pptx import Presentation

    relative_dir = Path("artifacts") / str(artifact.workspace_id) / str(artifact.meeting_id)
    output_dir = settings.MEDIA_ROOT / relative_dir
    output_dir.mkdir(parents=True, exist_ok=True)
    final_relative = relative_dir / f"{artifact.id}.pptx"
    final_path = settings.MEDIA_ROOT / final_relative
    tmp_path = final_path.with_suffix(".tmp")

    prs = Presentation()
    slides = outline.get("slides") if isinstance(outline, dict) else []
    if not slides:
        slides = [{"title": artifact.title, "bullets": ["No slide outline was generated."]}]

    for index, slide_data in enumerate(slides):
        layout = prs.slide_layouts[0] if index == 0 else prs.slide_layouts[1]
        slide = prs.slides.add_slide(layout)
        title = str(slide_data.get("title") or artifact.title or f"Slide {index + 1}")
        slide.shapes.title.text = title[:120]
        bullets = [str(item) for item in slide_data.get("bullets", []) if str(item).strip()]
        if index == 0 and len(slide.placeholders) > 1:
            slide.placeholders[1].text = "\n".join(bullets[:5]) if bullets else artifact.meeting.title
        elif len(slide.placeholders) > 1:
            text_frame = slide.placeholders[1].text_frame
            text_frame.clear()
            for bullet_index, bullet in enumerate(bullets[:8] or ["No bullet content available."]):
                paragraph = text_frame.paragraphs[0] if bullet_index == 0 else text_frame.add_paragraph()
                paragraph.text = bullet[:220]
                paragraph.level = 0

    prs.save(tmp_path)
    os.replace(tmp_path, final_path)
    return final_relative.as_posix()


def generate_artifact_content(artifact: GeneratedArtifact) -> dict:
    if artifact.kind == GeneratedArtifact.Kind.MERMAID:
        return build_mermaid(artifact)
    if artifact.kind == GeneratedArtifact.Kind.CHART:
        return build_chart(artifact)
    if artifact.kind == GeneratedArtifact.Kind.PPTX:
        outline = build_pptx_outline(artifact)
        file_path = build_pptx_file(artifact, outline)
        outline["download_ready"] = True
        outline["file_name"] = Path(file_path).name
        artifact.file_path = file_path
        return outline
    if artifact.kind == GeneratedArtifact.Kind.CANVAS:
        return build_canvas_scene_artifact(artifact)
    raise ValueError(f"Unsupported artifact kind: {artifact.kind}")
