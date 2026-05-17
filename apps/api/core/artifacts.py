"""Deterministic artifact generators used before full AI integration."""
from __future__ import annotations

import os
from pathlib import Path

from django.conf import settings

from .models import GeneratedArtifact, TranscriptSegment


def build_mermaid(artifact: GeneratedArtifact) -> dict:
    return {
        "diagram": "flowchart TD\n  A[Meeting] --> B[Decisions]\n  A --> C[Actions]\n  A --> D[Artifacts]",
    }


def build_chart(artifact: GeneratedArtifact) -> dict:
    count = TranscriptSegment.objects.filter(meeting=artifact.meeting).count()
    return {"type": "bar", "data": [{"name": "Transcript segments", "value": count}]}


def build_pptx_outline(artifact: GeneratedArtifact) -> dict:
    segments = TranscriptSegment.objects.filter(meeting=artifact.meeting).order_by("created_at")[:5]
    return {
        "slides": [
            {"title": artifact.meeting.title, "bullets": ["Meeting summary", "Decisions", "Actions"]},
            {"title": "Recent context", "bullets": [segment.text[:120] for segment in segments]},
        ]
    }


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
    raise ValueError(f"Unsupported artifact kind: {artifact.kind}")
