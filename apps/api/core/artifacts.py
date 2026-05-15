"""Deterministic artifact generators used before full AI integration."""
from __future__ import annotations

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


def generate_artifact_content(artifact: GeneratedArtifact) -> dict:
    if artifact.kind == GeneratedArtifact.Kind.MERMAID:
        return build_mermaid(artifact)
    if artifact.kind == GeneratedArtifact.Kind.CHART:
        return build_chart(artifact)
    if artifact.kind == GeneratedArtifact.Kind.PPTX:
        return build_pptx_outline(artifact)
    raise ValueError(f"Unsupported artifact kind: {artifact.kind}")
