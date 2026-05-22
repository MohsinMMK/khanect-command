"""Tests for gap-based speaker diarization."""
from __future__ import annotations

from django.test import SimpleTestCase

from core.diarization import DEFAULT_TURN_GAP_SECONDS, detect_speakers


class GapSpeakerDetectionTests(SimpleTestCase):
    # -- basic behavior --

    def test_empty_segments_returns_empty(self):
        self.assertEqual(detect_speakers([]), [])

    def test_single_segment_returns_one_speaker(self):
        segments = [{"start": 0.0, "end": 1.5, "text": "Hello world"}]
        result = detect_speakers(segments)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[0].full_text, "Hello world")

    def test_two_adjacent_segments_same_speaker(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": "Hello"},
            {"start": 1.1, "end": 2.0, "text": "world"},
        ]
        result = detect_speakers(segments, turn_gap_seconds=0.5)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[0].full_text, "Hello world")

    def test_large_gap_triggers_speaker_change(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": "Question?"},
            {"start": 4.0, "end": 5.0, "text": "Answer."},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 2)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[1].speaker, "Speaker 1")
        self.assertEqual(result[0].full_text, "Question?")
        self.assertEqual(result[1].full_text, "Answer.")

    def test_multiple_mixed_turns(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": "A1"},
            {"start": 3.5, "end": 4.5, "text": "B1"},
            {"start": 4.6, "end": 5.5, "text": "B2"},
            {"start": 8.0, "end": 9.0, "text": "A2"},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 3)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[1].speaker, "Speaker 1")
        self.assertEqual(result[2].speaker, "Speaker 2")
        self.assertEqual(result[0].full_text, "A1")
        self.assertEqual(result[1].full_text, "B1 B2")
        self.assertEqual(result[2].full_text, "A2")

    # -- filtering edge cases --

    def test_none_text_value_does_not_crash(self):
        """R2 fix: dict.get('text', '') returns None when key exists with None value."""
        segments = [
            {"start": 0.0, "end": 1.0, "text": None},
            {"start": 1.5, "end": 2.5, "text": "Real text"},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[0].full_text, "Real text")

    def test_whitespace_only_text_filtered(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": "   "},
            {"start": 1.5, "end": 2.5, "text": "\t\n"},
            {"start": 3.0, "end": 4.0, "text": "Valid text"},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].full_text, "Valid text")

    def test_no_text_segments_skipped(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": ""},
            {"start": 3.0, "end": 4.0, "text": "Hi"},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[0].full_text, "Hi")

    def test_all_segments_filtered_out_returns_empty(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": ""},
            {"start": 2.0, "end": 3.0, "text": None},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(result, [])

    # -- boundary and edge cases --

    def test_gap_exactly_at_threshold_triggers_change(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": "First"},
            {"start": 3.0, "end": 4.0, "text": "Second"},
        ]
        # gap = 3.0 - 1.0 = 2.0 == threshold → speaker change
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 2)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[1].speaker, "Speaker 1")

    def test_negative_gap_no_speaker_change(self):
        """Overlapping segments should not trigger a speaker change."""
        segments = [
            {"start": 0.0, "end": 2.0, "text": "Overlap me"},
            {"start": 1.0, "end": 3.0, "text": "I overlap"},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[0].full_text, "Overlap me I overlap")

    # -- existing speaker labels --

    def test_existing_speakers_preserved_and_extended(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": "First"},
            {"start": 3.0, "end": 4.0, "text": "Second"},
            {"start": 6.0, "end": 7.0, "text": "Third"},
        ]
        result = detect_speakers(
            segments,
            existing_speakers=["Speaker 0", "Speaker 1"],
            turn_gap_seconds=2.0,
        )
        self.assertEqual(len(result), 3)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[1].speaker, "Speaker 1")
        self.assertEqual(result[2].speaker, "Speaker 2")

    def test_existing_speakers_with_more_entries_than_needed(self):
        segments = [{"start": 0.0, "end": 1.0, "text": "Only one"}]
        result = detect_speakers(
            segments,
            existing_speakers=["Speaker 0", "Speaker 1", "Speaker 2"],
            turn_gap_seconds=2.0,
        )
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].speaker, "Speaker 0")

    # -- large speaker counts --

    def test_many_speakers_numeric_labels_work(self):
        """30 speakers: Speaker 0 to Speaker 29."""
        segments = []
        for i in range(30):
            segments.append(
                {"start": float(i * 4), "end": float(i * 4 + 1), "text": f"Speaker{i}"}
            )
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 30)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[29].speaker, "Speaker 29")

    # -- segment-level metadata --

    def test_segments_preserved_in_result(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": "Hello"},
            {"start": 3.0, "end": 4.0, "text": "World"},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 2)
        self.assertEqual(result[0].segments, [segments[0]])
        self.assertEqual(result[1].segments, [segments[1]])

    def test_missing_start_end_keys_defaults(self):
        segments = [
            {"text": "No timing fields"},
            {"start": 3.0, "end": 4.0, "text": "Has timing"},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        # gap: 3.0 - 0.0 (default) = 3.0 >= 2.0 → change
        self.assertEqual(len(result), 2)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[0].full_text, "No timing fields")
        self.assertEqual(result[1].speaker, "Speaker 1")
        self.assertEqual(result[1].full_text, "Has timing")

    def test_default_turn_gap_is_applied_when_not_specified(self):
        """Verify default gap is actually used (not just a constant test)."""
        segments = [
            {"start": 0.0, "end": 1.0, "text": "A"},
            {"start": 1.0 + DEFAULT_TURN_GAP_SECONDS + 0.1, "end": 3.1, "text": "B"},
        ]
        result = detect_speakers(segments)  # no turn_gap_seconds arg
        self.assertEqual(len(result), 2)
        self.assertEqual(result[0].speaker, "Speaker 0")
        self.assertEqual(result[1].speaker, "Speaker 1")
