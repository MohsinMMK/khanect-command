"""Deterministic Agno-facing agentic workflow adapter."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from django.conf import settings

from .models import ActionItem, Meeting, MeetingDecision, MeetingSummary, TranscriptSegment, UploadedContext


AGENTIC_WORKFLOW_TYPES = {"war_room", "future_simulation", "stakeholder_panel", "memory_mint", "artifact_pack"}


@dataclass(frozen=True)
class AgentStep:
    agent: str
    tool_name: str
    current_task: str
    confidence: float
    output: dict[str, Any]
    requires_approval: bool = False


def agno_runtime_available() -> bool:
    try:
        import agno  # noqa: F401
    except Exception:
        return False
    return True


def collect_meeting_context(meeting: Meeting) -> dict[str, Any]:
    segments = list(TranscriptSegment.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("start_ms", "created_at")[:60])
    decisions = list(MeetingDecision.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:20])
    actions = list(ActionItem.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:20])
    summary = MeetingSummary.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-revision", "-created_at").first()
    uploads = list(UploadedContext.objects.filter(workspace=meeting.workspace, status="ready").order_by("-created_at")[:10])
    transcript_text = "\n".join(f"{item.speaker or 'Speaker'}: {item.text}" for item in segments)
    return {
        "segments": segments,
        "decisions": decisions,
        "actions": actions,
        "summary": summary,
        "uploads": uploads,
        "transcript_text": transcript_text,
    }


def build_agentic_plan(*, meeting: Meeting, workflow_type: str, prompt: str, options: dict[str, Any] | None = None) -> dict[str, Any]:
    options = options or {}
    context = collect_meeting_context(meeting)
    transcript_text = context["transcript_text"] or "No transcript has been captured yet."
    decision_titles = [decision.title for decision in context["decisions"][:5]]
    action_titles = [item.title for item in context["actions"][:5]]
    context_titles = [upload.name for upload in context["uploads"][:5]]
    focus = prompt or meeting.title
    runtime = "agno" if agno_runtime_available() else "deterministic-adapter"

    contradictions = []
    if decision_titles:
        contradictions.append(f"Compare '{focus}' against prior decision: {decision_titles[0]}.")
    if "public" in focus.lower() and "approval" not in transcript_text.lower():
        contradictions.append("Public-facing changes need explicit approval evidence before execution.")
    if not contradictions:
        contradictions.append("No blocking contradiction found; keep claims source-backed before action.")

    scenarios = [
        {"name": "Best case", "outcome": f"{focus} moves forward with clear owners and approval evidence.", "risk": "Low if approvals and rollback evidence exist."},
        {"name": "Likely case", "outcome": "The team needs one more validation loop before execution.", "risk": "Medium; missing owners or stale context can slow follow-up."},
        {"name": "Failure case", "outcome": "The decision is acted on without enough evidence or authority.", "risk": "High; require approve-to-act gates."},
    ]

    stakeholder_roles = options.get("stakeholders") or ["customer", "security", "ops", "finance", "engineering"]
    stakeholder_panel = [
        {"role": role, "objection": f"{role.title()} perspective needs proof before '{focus}' becomes an action.", "acceptance_criteria": f"{role.title()} risk is named and assigned."}
        for role in stakeholder_roles[:6]
    ]

    memory_fact = f"{meeting.title}: agentic workflow reviewed '{focus}' with approve-to-act controls."
    steps = [
        AgentStep(
            agent="Researcher",
            tool_name="researcher.source_scan",
            current_task="Collect source-backed context and meeting evidence.",
            confidence=0.72,
            output={"sources": context_titles, "summary": f"Reviewed {len(context['segments'])} transcript segment(s), {len(context_titles)} context upload(s), and prompt focus."},
        ),
        AgentStep(
            agent="Skeptic",
            tool_name="skeptic.contradiction_radar",
            current_task="Challenge claims against decisions, transcript, and approval requirements.",
            confidence=0.81,
            output={"objections": contradictions, "blocking": False},
        ),
        AgentStep(
            agent="Strategist",
            tool_name="strategist.future_simulator",
            current_task="Simulate likely outcomes before the team acts.",
            confidence=0.77,
            output={"scenarios": scenarios},
        ),
        AgentStep(
            agent="Artifact Builder",
            tool_name="artifact_builder.pack_draft",
            current_task="Draft output package options without creating external side effects.",
            confidence=0.69,
            output={"drafts": ["decision map", "risk chart", "briefing deck"], "recommended": "briefing deck"},
        ),
        AgentStep(
            agent="Memory Curator",
            tool_name="memory_curator.memory_mint",
            current_task="Propose durable memory, pending human approval.",
            confidence=0.84,
            output={"fact": memory_fact, "source": "agentic_workflow", "scope": "meeting", "sensitivity": "normal"},
            requires_approval=True,
        ),
        AgentStep(
            agent="Follow-up Operator",
            tool_name="operator.approve_to_act_queue",
            current_task="Prepare follow-up actions for approval.",
            confidence=0.74,
            output={"prepared_actions": ["save_memory", "generate_artifact_pack", "schedule_research_followup"], "pending_approval": True, "existing_actions": action_titles},
            requires_approval=True,
        ),
    ]

    if workflow_type == "future_simulation":
        steps = [step for step in steps if step.agent in {"Strategist", "Skeptic", "Follow-up Operator"}]
    elif workflow_type == "stakeholder_panel":
        steps = [step for step in steps if step.agent in {"Researcher", "Skeptic", "Follow-up Operator"}]
        steps[1] = AgentStep(
            agent="Skeptic",
            tool_name="skeptic.synthetic_stakeholder_panel",
            current_task="Role-play missing stakeholder perspectives.",
            confidence=0.79,
            output={"stakeholders": stakeholder_panel},
        )
    elif workflow_type == "memory_mint":
        steps = [step for step in steps if step.agent in {"Memory Curator", "Follow-up Operator"}]
    elif workflow_type == "artifact_pack":
        steps = [step for step in steps if step.agent in {"Researcher", "Artifact Builder", "Follow-up Operator"}]

    return {
        "runtime": runtime,
        "workflow_type": workflow_type,
        "focus": focus,
        "steps": steps,
        "simulation_outputs": [{"prompt": focus, "scenarios": scenarios}],
        "stakeholder_panel": stakeholder_panel,
        "memory_proposal": {
            "fact": memory_fact,
            "source": "agentic_workflow",
            "scope": "meeting",
            "sensitivity": "normal",
            "confidence": 0.84,
            "metadata": {"runtime": runtime, "workflow_type": workflow_type},
        },
        "approval_payload": {
            "action": "save_memory",
            "fact": memory_fact,
            "requires": "user_approval",
            "runtime": runtime,
            "agno_enabled": bool(getattr(settings, "AGNO_ENABLED", True)),
        },
    }
