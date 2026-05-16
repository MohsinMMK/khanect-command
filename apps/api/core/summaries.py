"""Meeting summary prompt and parsing helpers."""
from __future__ import annotations

import json
from typing import Any

from django.conf import settings

from .models import ActionItem, Meeting, MeetingDecision, MeetingSummary, TranscriptSegment
from .services import retrieve_context


def build_summary_query(meeting: Meeting) -> str:
    segments = TranscriptSegment.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:5]
    decisions = MeetingDecision.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:5]
    actions = ActionItem.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:5]
    parts = [meeting.title]
    parts.extend(segment.text for segment in reversed(list(segments)))
    parts.extend(decision.title for decision in decisions)
    parts.extend(action.title for action in actions)
    return " ".join(part for part in parts if part).strip()


def collect_summary_inputs(meeting: Meeting) -> dict[str, Any]:
    segments = list(
        TranscriptSegment.objects.filter(workspace=meeting.workspace, meeting=meeting)
        .order_by("-start_ms", "-created_at")[: settings.SUMMARY_MAX_SEGMENTS]
    )
    segments.reverse()
    decisions = list(MeetingDecision.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:20])
    action_items = list(ActionItem.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("status", "due_at", "-created_at")[:20])
    previous_summary = MeetingSummary.objects.filter(
        workspace=meeting.workspace,
        meeting=meeting,
        status=MeetingSummary.Status.READY,
    ).order_by("-revision", "-created_at").first()
    query = build_summary_query(meeting)
    context_results = retrieve_context(meeting.workspace, query, limit=settings.SUMMARY_MAX_CONTEXT_CHUNKS) if query else []
    return {
        "segments": segments,
        "decisions": decisions,
        "action_items": action_items,
        "previous_summary": previous_summary,
        "context_results": context_results,
    }


def build_summary_prompt(
    meeting: Meeting,
    *,
    previous_summary: MeetingSummary | None,
    segments: list[TranscriptSegment],
    context_results: list[dict],
    decisions: list[MeetingDecision],
    action_items: list[ActionItem],
) -> str:
    transcript = "\n".join(
        f"- {segment.speaker + ': ' if segment.speaker else ''}{segment.text}" for segment in segments
    )
    context = "\n".join(f"- [{item.get('id')}] {item.get('text', '')}" for item in context_results)
    decision_text = "\n".join(f"- {item.title}: {item.description}" for item in decisions)
    action_text = "\n".join(f"- {item.title} ({item.status}) owner={item.owner_label or 'unknown'}" for item in action_items)
    previous = previous_summary.summary_text if previous_summary else ""
    prompt = f"""
You are summarizing meeting context for Khanect Command.
Return strict JSON only with keys: summary_text (string), key_points (array of strings), open_questions (array of strings).
Do not invent facts. If evidence is thin, say what is known and list open questions.

Meeting: {meeting.title}

Previous summary:
{previous or 'None'}

Transcript segments:
{transcript or 'No transcript yet.'}

Decisions:
{decision_text or 'None'}

Action items:
{action_text or 'None'}

Retrieved context:
{context or 'None'}
""".strip()
    return prompt[: settings.SUMMARY_PROMPT_CHAR_LIMIT]


def parse_summary_response(text: str) -> dict[str, Any]:
    raw = text.strip()
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return {"summary_text": raw, "key_points": [], "open_questions": []}
    summary_text = str(data.get("summary_text") or data.get("summary") or "").strip()
    key_points = _string_list(data.get("key_points"))
    open_questions = _string_list(data.get("open_questions"))
    if not summary_text:
        summary_text = raw
    return {"summary_text": summary_text, "key_points": key_points, "open_questions": open_questions}


def context_refs(context_results: list[dict]) -> list[dict]:
    refs = []
    for item in context_results:
        refs.append({"id": str(item.get("id", "")), "score": item.get("score"), "text": str(item.get("text", ""))[:240]})
    return refs


def _string_list(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()]
