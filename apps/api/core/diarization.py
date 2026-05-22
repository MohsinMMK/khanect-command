"""Speaker diarization for CPU-only environments.

Uses Whisper word-level timestamps to detect speaker turns via silence-gap
thresholding. No GPU-heavy pyannote dependency. Assigns sequential numeric
speaker labels ("Speaker 0", "Speaker 1", ...) per meeting chunk.

Cross-chunk speaker consistency (existing_speakers parameter) is planned
but not yet wired into the STT task. Each chunk currently restarts at
"Speaker 0".
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

# Minimum silence gap (seconds) between segments to consider a speaker change.
# Reasonable default for meeting conversations. Can be tuned per workspace later.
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
        existing_speakers: (Future) Known speaker labels from prior chunks.
            Not yet wired into the STT task — each chunk restarts labels.
        turn_gap_seconds: Silence gap that indicates a speaker change.

    Returns:
        List of DiarizationResult per speaker turn, in chronological order.
    """
    if not segments:
        return []

    # filter out empty/whitespace/null segments
    segments = [s for s in segments if (s.get("text") or "").strip()]
    if not segments:
        return []

    known = list(existing_speakers or [])
    speaker_index = 0  # start at index 0, reuses known[0] if any
    results: list[DiarizationResult] = []

    current_speaker = _speaker_label(known, speaker_index)
    current_segments: list[dict[str, Any]] = [segments[0]]
    current_text_parts: list[str] = [(segments[0].get("text") or "").strip()]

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
            current_speaker = _speaker_label(known, speaker_index)
            current_segments = [curr]
            current_text_parts = [(curr.get("text") or "").strip()]
        else:
            current_segments.append(curr)
            current_text_parts.append((curr.get("text") or "").strip())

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


def _speaker_label(known: list[str], index: int) -> str:
    """Return cached speaker label or generate new numeric label.

    Labels are "Speaker 0", "Speaker 1", ... — simple numeric scheme
    that avoids complex letter-wrapping logic. The known list is mutated
    in place to cache generated labels.
    """
    if index < len(known):
        return known[index]
    while len(known) <= index:
        known.append(f"Speaker {len(known)}")
    return known[index]
