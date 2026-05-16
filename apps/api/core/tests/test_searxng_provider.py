from __future__ import annotations

import json
from io import BytesIO
from unittest.mock import patch

from django.test import SimpleTestCase

from core.search import SearxngSearchProvider


class _HttpResponse(BytesIO):
    def __init__(self, payload: dict, status: int = 200):
        super().__init__(json.dumps(payload).encode("utf-8"))
        self.status = status

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, traceback):
        return False


class SearxngSearchProviderTests(SimpleTestCase):
    @patch("core.search.urlopen")
    def test_search_normalizes_source_aware_results(self, urlopen):
        urlopen.return_value = _HttpResponse(
            {
                "results": [
                    {
                        "title": "Django Channels",
                        "url": "https://channels.readthedocs.io/",
                        "content": "Async support for Django",
                        "engine": "brave",
                        "category": "it",
                        "score": 4.5,
                        "publishedDate": "2026-05-01",
                    },
                    {
                        "title": "Django docs",
                        "url": "https://docs.djangoproject.com/",
                        "content": "",
                        "engines": ["duckduckgo", "google"],
                    },
                ]
            }
        )
        provider = SearxngSearchProvider(base_url="https://search.local", timeout_seconds=2, max_results=1)

        response = provider.search("django channels", params={"language": "en"})

        self.assertTrue(response.ok)
        self.assertEqual(response.status, "ok")
        self.assertEqual(response.query, "django channels")
        self.assertEqual(len(response.results), 1)
        self.assertEqual(response.results[0].title, "Django Channels")
        self.assertEqual(response.results[0].url, "https://channels.readthedocs.io/")
        self.assertEqual(response.results[0].snippet, "Async support for Django")
        self.assertEqual(response.results[0].sources, ["brave"])
        self.assertEqual(response.results[0].category, "it")
        self.assertEqual(response.results[0].score, 4.5)
        self.assertEqual(response.results[0].published_at, "2026-05-01")

        request = urlopen.call_args.args[0]
        self.assertEqual(request.get_method(), "GET")
        self.assertEqual(request.headers["Accept"], "application/json")
        self.assertIn("/search?", request.full_url)
        self.assertIn("q=django+channels", request.full_url)
        self.assertIn("format=json", request.full_url)
        self.assertIn("language=en", request.full_url)
        self.assertEqual(urlopen.call_args.kwargs["timeout"], 2)

    @patch("core.search.urlopen")
    def test_search_returns_degraded_response_for_http_error(self, urlopen):
        urlopen.return_value = _HttpResponse({"error": "rate limited"}, status=429)
        provider = SearxngSearchProvider(base_url="https://search.local")

        response = provider.search("django")

        self.assertFalse(response.ok)
        self.assertEqual(response.status, "degraded")
        self.assertEqual(response.results, [])
        self.assertIn("HTTP 429", response.error)

    @patch("core.search.urlopen")
    def test_search_returns_degraded_response_for_invalid_json(self, urlopen):
        urlopen.return_value = BytesIO(b"{not-json")
        urlopen.return_value.status = 200
        urlopen.return_value.__enter__ = lambda self: self
        urlopen.return_value.__exit__ = lambda self, exc_type, exc, traceback: False
        provider = SearxngSearchProvider(base_url="https://search.local")

        response = provider.search("django")

        self.assertFalse(response.ok)
        self.assertEqual(response.status, "degraded")
        self.assertEqual(response.results, [])
        self.assertIn("Invalid JSON", response.error)

    @patch("core.search.urlopen")
    def test_search_returns_degraded_response_for_network_error(self, urlopen):
        urlopen.side_effect = TimeoutError("timed out")
        provider = SearxngSearchProvider(base_url="https://search.local", max_retries=0)

        response = provider.search("django")

        self.assertFalse(response.ok)
        self.assertEqual(response.status, "degraded")
        self.assertEqual(response.results, [])
        self.assertIn("timed out", response.error)

    @patch("core.search.urlopen")
    def test_search_retries_transient_network_errors(self, urlopen):
        urlopen.side_effect = [TimeoutError("timed out"), _HttpResponse({"results": []})]
        provider = SearxngSearchProvider(base_url="https://search.local", max_retries=1)

        response = provider.search("django")

        self.assertTrue(response.ok)
        self.assertEqual(response.status, "ok")
        self.assertEqual(urlopen.call_count, 2)

    def test_search_rejects_blank_query_without_network_call(self):
        provider = SearxngSearchProvider(base_url="https://search.local")

        response = provider.search("   ")

        self.assertFalse(response.ok)
        self.assertEqual(response.status, "degraded")
        self.assertEqual(response.results, [])
        self.assertEqual(response.error, "query required")
