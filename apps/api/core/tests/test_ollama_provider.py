from __future__ import annotations

import json
from io import BytesIO
from urllib.error import HTTPError, URLError
from unittest.mock import patch

from django.test import SimpleTestCase

from core.llm import OllamaGenerationClient


class StubResponse:
    def __init__(self, payload: bytes, status: int = 200):
        self.payload = payload
        self.status = status

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, traceback):
        return False

    def read(self):
        return self.payload


class OllamaGenerationClientTests(SimpleTestCase):
    @patch("core.llm.urlopen")
    def test_generate_posts_bounded_non_streaming_request(self, urlopen_mock):
        urlopen_mock.return_value = StubResponse(
            json.dumps({"response": "Summarize the action items.", "done": True}).encode()
        )
        client = OllamaGenerationClient(
            base_url="http://ollama:11434/",
            model="qwen3:1.7b",
            timeout_seconds=7,
            max_tokens=96,
            options={"temperature": 0.2},
        )

        result = client.generate("List action items")

        self.assertTrue(result.ok)
        self.assertEqual(result.text, "Summarize the action items.")
        self.assertEqual(result.model, "qwen3:1.7b")
        self.assertEqual(result.status_code, 200)
        request = urlopen_mock.call_args.args[0]
        self.assertEqual(request.full_url, "http://ollama:11434/api/generate")
        self.assertEqual(request.get_method(), "POST")
        self.assertEqual(urlopen_mock.call_args.kwargs["timeout"], 7)
        self.assertEqual(request.headers["Content-type"], "application/json")
        body = json.loads(request.data.decode())
        self.assertEqual(body["model"], "qwen3:1.7b")
        self.assertEqual(body["prompt"], "List action items")
        self.assertFalse(body["stream"])
        self.assertEqual(body["options"]["num_predict"], 96)
        self.assertEqual(body["options"]["temperature"], 0.2)

    def test_generate_rejects_blank_prompt_without_network_call(self):
        client = OllamaGenerationClient()

        with patch("core.llm.urlopen") as urlopen_mock:
            result = client.generate("  ")

        self.assertFalse(result.ok)
        self.assertEqual(result.error, "prompt required")
        urlopen_mock.assert_not_called()

    @patch("core.llm.urlopen")
    def test_generate_returns_failure_for_http_errors(self, urlopen_mock):
        urlopen_mock.side_effect = HTTPError(
            "http://localhost:11434/api/generate",
            503,
            "Service Unavailable",
            hdrs={},
            fp=BytesIO(b'{"error":"model unavailable"}'),
        )

        result = OllamaGenerationClient(max_retries=0).generate("summarize")

        self.assertFalse(result.ok)
        self.assertEqual(result.status_code, 503)
        self.assertIn("model unavailable", result.error)

    @patch("core.llm.urlopen")
    def test_generate_returns_failure_for_network_errors(self, urlopen_mock):
        urlopen_mock.side_effect = URLError("connection refused")

        result = OllamaGenerationClient(max_retries=0).generate("summarize")

        self.assertFalse(result.ok)
        self.assertIn("connection refused", result.error)

    @patch("core.llm.urlopen")
    def test_generate_retries_transient_network_errors(self, urlopen_mock):
        urlopen_mock.side_effect = [
            TimeoutError("timed out"),
            StubResponse(json.dumps({"response": "Recovered", "done": True}).encode()),
        ]

        result = OllamaGenerationClient(max_retries=1).generate("summarize")

        self.assertTrue(result.ok)
        self.assertEqual(result.text, "Recovered")
        self.assertEqual(urlopen_mock.call_count, 2)

    @patch("core.llm.urlopen")
    def test_generate_returns_failure_for_invalid_json(self, urlopen_mock):
        urlopen_mock.return_value = StubResponse(b"not-json")

        result = OllamaGenerationClient().generate("summarize")

        self.assertFalse(result.ok)
        self.assertIn("invalid JSON", result.error)
