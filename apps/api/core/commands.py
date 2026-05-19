"""Deterministic meeting command router for 14-03."""
from __future__ import annotations

from dataclasses import dataclass, field

from .models import GeneratedArtifact, MeetingCommand


@dataclass(frozen=True)
class CommandIntent:
    command_type: str
    payload: dict = field(default_factory=dict)


def classify_command(text: str) -> CommandIntent:
    normalized = " ".join(text.lower().split())
    if not normalized:
        return CommandIntent(MeetingCommand.CommandType.UNSUPPORTED, {"reason": "empty command"})
    if _is_canvas_intent(normalized):
        return CommandIntent(MeetingCommand.CommandType.ARTIFACT_REQUEST, {"kind": GeneratedArtifact.Kind.CANVAS, "title": _artifact_title(text)})
    if any(term in normalized for term in ["summary", "summarize", "recap"]):
        return CommandIntent(MeetingCommand.CommandType.SUMMARY_REFRESH, {"trigger": "command"})
    if any(term in normalized for term in ["research", "search", "look up", "find "]):
        query = _strip_prefixes(text, ["research", "search", "look up", "find"])
        return CommandIntent(MeetingCommand.CommandType.RESEARCH_SEARCH, {"query": query or text})
    if any(term in normalized for term in ["war room", "agent team", "agentic workflow", "future simulation", "stakeholder panel", "memory mint"]):
        return CommandIntent(MeetingCommand.CommandType.AGENTIC_WORKFLOW, {"workflow_type": _agentic_workflow_type(normalized), "prompt": text.strip()})
    if any(term in normalized for term in ["artifact", "chart", "diagram", "mermaid", "deck", "pptx", "slides"]):
        return CommandIntent(MeetingCommand.CommandType.ARTIFACT_REQUEST, {"kind": _artifact_kind(normalized), "title": _artifact_title(text)})
    return CommandIntent(MeetingCommand.CommandType.UNSUPPORTED, {"reason": "No supported command intent detected."})


def _is_canvas_intent(normalized: str) -> bool:
    canvas_nouns = ["canvas", "architecture", "workflow", "system map", "process map", "diagram"]
    canvas_verbs = ["draw", "sketch", "map", "visualize", "turn this into", "create canvas", "build canvas", "make canvas"]
    if "mermaid" in normalized or "chart" in normalized or "slides" in normalized or "pptx" in normalized or "deck" in normalized:
        return False
    return any(verb in normalized for verb in canvas_verbs) and any(noun in normalized for noun in canvas_nouns)


def is_transcript_canvas_command(text: str) -> bool:
    normalized = " ".join(text.lower().split())
    if not _is_canvas_intent(normalized):
        return False
    command_markers = ["khanect", "assistant", "ai", "please", "can you", "let's", "lets", "draw", "sketch", "map", "visualize"]
    return any(marker in normalized for marker in command_markers)


def _artifact_kind(normalized: str) -> str:
    if "mermaid" in normalized or "diagram" in normalized:
        return GeneratedArtifact.Kind.MERMAID
    if "deck" in normalized or "pptx" in normalized or "slides" in normalized:
        return GeneratedArtifact.Kind.PPTX
    return GeneratedArtifact.Kind.CHART


def _agentic_workflow_type(normalized: str) -> str:
    if "future simulation" in normalized:
        return "future_simulation"
    if "stakeholder panel" in normalized:
        return "stakeholder_panel"
    if "memory mint" in normalized:
        return "memory_mint"
    return "war_room"


def _artifact_title(text: str) -> str:
    title = text.strip()[:160]
    return title or "Meeting artifact"


def _strip_prefixes(text: str, prefixes: list[str]) -> str:
    stripped = text.strip()
    lowered = stripped.lower()
    for prefix in prefixes:
        if lowered.startswith(prefix):
            return stripped[len(prefix):].strip(" :.-")
    return stripped
