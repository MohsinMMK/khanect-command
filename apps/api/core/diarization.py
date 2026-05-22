"""Gap-based speaker diarization. CPU-only; no pyannote dependency."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

# Silence gap (seconds) that indicates a speaker change.
# Reasonable default for meeting conversations; tuneable per workspace later.
DEFAULT_TURN_GAP_SECONDS = 2.0


@dataclass
class DiarizationResult:
    speaker: str
    segments: list[dict[str, Any]] = field(default_factory=list)
    full_text: str = ""


def detect_speakers(
    segments: list[dict[str, Any]],
    *,
    existing_speakers: list[str] | None = None,
    turn_gap_seconds: float = DEFAULT_TURN_GAP_SECONDS,
) -> list[DiarizationResult]:
    """Assign speaker labels to Whisper segments via gap-based turn detection.

    existing_speakers is planned for cross-chunk consistency but not yet
    wired into the STT task — each chunk restarts at ``"Speaker 0"``.
    """
    if not segments:
        return []

    segments = [s for s in segments if (s["text"] or "").strip()]
    if not segments:
        return []

    known = list(existing_speakers or [])
    speaker_index = 0
    results: list[DiarizationResult] = []

    current_speaker = _speaker_label(known, speaker_index)
    current_segments: list[dict[str, Any]] = [segments[0]]
    current_text_parts: list[str] = [(segments[0]["text"] or "").strip()]

    for i in range(1, len(segments)):
        prev = segments[i - 1]
        curr = segments[i]
        gap = curr["start"] - prev["end"]

        if gap >= turn_gap_seconds and current_segments:
            results.append(
                DiarizationResult(
                    speaker=current_speaker,
                    segments=list(current_segments),
                    full_text=" ".join(current_text_parts).strip(),
                )
            )
            speaker_index += 1
            current_speaker = _speaker_label(known, speaker_index)
            current_segments = [curr]
            current_text_parts = [(curr["text"] or "").strip()]
        else:
            current_segments.append(curr)
            current_text_parts.append((curr["text"] or "").strip())

    if current_segments:
        results.append(
            DiarizationResult(
                speaker=current_speaker,
                segments=list(current_segments),
                full_text=" ".join(current_text_parts).strip(),
            )
        )

    return results


def _speaker_label(known: list[str], index: int) -> str:
    """Return cached or new numeric label: "Speaker 0", "Speaker 1", ..."""
    if index < len(known):
        return known[index]
    while len(known) <= index:
        known.append(f"Speaker {len(known)}")
    return known[index]
