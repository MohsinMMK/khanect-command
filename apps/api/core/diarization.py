"""Speaker diarization for CPU-only environments.

Uses Whisper word-level timestamps to detect speaker turns via silence-gap
thresholding. No GPU-heavy pyannote dependency. Assigns sequential speaker
labels (Speaker A, Speaker B, ...) per meeting chunk.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any

logger = logging.getLogger("core.diarization")

# Minimum silence gap (seconds) between segments to consider a speaker change.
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
    """Assign speaker labels to Whisper segments using gap-based turn detection.

    Args:
        segments: Whisper segment dicts with 'start', 'end', 'text' keys.
        existing_speakers: Known speaker labels from prior chunks (preserves order).
        turn_gap_seconds: Silence gap that indicates a speaker change.

    Returns:
        List of DiarizationResult per speaker turn, in chronological order.
    """
    if not segments:
        return []

    # filter out empty/whitespace-only segments
    segments = [s for s in segments if s.get("text", "").strip()]
    if not segments:
        return []

    known = list(existing_speakers or [])
    speaker_index = 0  # start at index 0, reuses known[0] if exists
    results: list[DiarizationResult] = []

    current_speaker = _next_speaker_label(known, speaker_index)
    current_segments: list[dict[str, Any]] = [segments[0]]
    current_text_parts: list[str] = [segments[0].get("text", "").strip()]

    for i in range(1, len(segments)):
        prev = segments[i - 1]
        curr = segments[i]
        gap = curr.get("start", 0.0) - prev.get("end", 0.0)

        if gap >= turn_gap_seconds and current_segments:
            # speaker turn detected — flush current speaker
            results.append(
                DiarizationResult(
                    speaker=current_speaker,
                    segments=list(current_segments),
                    full_text=" ".join(current_text_parts).strip(),
                )
            )
            # rotate to next speaker
            speaker_index += 1
            current_speaker = _next_speaker_label(known, speaker_index)
            current_segments = [curr]
            current_text_parts = [curr.get("text", "").strip()]
        else:
            current_segments.append(curr)
            current_text_parts.append(curr.get("text", "").strip())

    # flush last speaker
    if current_segments:
        results.append(
            DiarizationResult(
                speaker=current_speaker,
                segments=list(current_segments),
                full_text=" ".join(current_text_parts).strip(),
            )
        )

    return results


def _next_speaker_label(known: list[str], desired_index: int) -> str:
    """Return Speaker A, Speaker B, ... from known list or next sequential.

    Args:
        known: Mutated in place — new labels are appended.
        desired_index: The global speaker index to resolve.
    """
    if desired_index < len(known):
        return known[desired_index]
    # generate new labels up to desired_index
    while len(known) <= desired_index:
        letter = _index_to_letters(len(known))
        known.append(f"Speaker {letter}")
    return known[desired_index]


def _index_to_letters(index: int) -> str:
    """Convert 0→A, 1→B, ..., 25→Z, 26→AA, 27→AB, ..."""
    result = ""
    n = index
    while True:
        n, rem = divmod(n, 26)
        result = chr(ord("A") + rem) + result
        if n == 0:
            break
        n -= 1
    return result
