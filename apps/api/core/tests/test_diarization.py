"""Tests for gap-based speaker diarization."""
from __future__ import annotations

from django.test import SimpleTestCase

from core.diarization import DEFAULT_TURN_GAP_SECONDS, detect_speakers


class GapSpeakerDetectionTests(SimpleTestCase):
    def test_empty_segments_returns_empty(self):
        self.assertEqual(detect_speakers([]), [])

    def test_single_segment_returns_one_speaker(self):
        segments = [{"start": 0.0, "end": 1.5, "text": "Hello world"}]
        result = detect_speakers(segments)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].speaker, "Speaker A")
        self.assertEqual(result[0].full_text, "Hello world")

    def test_two_adjacent_segments_same_speaker(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": "Hello"},
            {"start": 1.1, "end": 2.0, "text": "world"},
        ]
        result = detect_speakers(segments, turn_gap_seconds=0.5)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].speaker, "Speaker A")
        self.assertEqual(result[0].full_text, "Hello world")

    def test_large_gap_triggers_speaker_change(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": "Question?"},
            {"start": 4.0, "end": 5.0, "text": "Answer."},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 2)
        self.assertEqual(result[0].speaker, "Speaker A")
        self.assertEqual(result[1].speaker, "Speaker B")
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
        self.assertEqual(result[0].speaker, "Speaker A")
        self.assertEqual(result[1].speaker, "Speaker B")
        self.assertEqual(result[2].speaker, "Speaker C")
        self.assertEqual(result[0].full_text, "A1")
        self.assertEqual(result[1].full_text, "B1 B2")
        self.assertEqual(result[2].full_text, "A2")

    def test_existing_speakers_preserved(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": "First"},
            {"start": 3.0, "end": 4.0, "text": "Second"},
        ]
        result = detect_speakers(segments, existing_speakers=["Speaker A"], turn_gap_seconds=2.0)
        self.assertEqual(len(result), 2)
        self.assertEqual(result[0].speaker, "Speaker A")
        self.assertEqual(result[1].speaker, "Speaker B")

    def test_no_text_segments_skipped(self):
        segments = [
            {"start": 0.0, "end": 1.0, "text": ""},
            {"start": 3.0, "end": 4.0, "text": "Hi"},
        ]
        result = detect_speakers(segments, turn_gap_seconds=2.0)
        self.assertEqual(len(result), 1)
        self.assertTrue(result[0].full_text)

    def test_default_turn_gap_used(self):
        self.assertEqual(DEFAULT_TURN_GAP_SECONDS, 2.0)
