"""Search provider adapters."""
from __future__ import annotations

from dataclasses import dataclass, field
import json
from json import JSONDecodeError
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


@dataclass(frozen=True)
class SearchResult:
    title: str
    url: str
    snippet: str = ""
    sources: list[str] = field(default_factory=list)
    category: str = ""
    score: float | None = None
    published_at: str | None = None
    raw: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class SearchProviderResponse:
    ok: bool
    query: str
    results: list[SearchResult]
    status: str
    error: str = ""
    raw: dict[str, Any] = field(default_factory=dict)


class SearxngSearchProvider:
    name = "searxng"

    def __init__(
        self,
        *,
        base_url: str,
        timeout_seconds: float = 5.0,
        max_results: int = 5,
        default_params: dict[str, str] | None = None,
    ):
        self.base_url = base_url.rstrip("/")
        self.timeout_seconds = timeout_seconds
        self.max_results = max(0, max_results)
        self.default_params = default_params or {}

    def search(self, query: str, *, params: dict[str, str] | None = None) -> SearchProviderResponse:
        normalized_query = query.strip()
        if not normalized_query:
            return self._degraded(normalized_query, "query required")
        if not self.base_url:
            return self._degraded(normalized_query, "base_url required")

        try:
            request = Request(self._search_url(normalized_query, params), headers={"Accept": "application/json"})
            with urlopen(request, timeout=self.timeout_seconds) as response:
                status_code = getattr(response, "status", 200)
                body = response.read()
            if status_code < 200 or status_code >= 300:
                return self._degraded(normalized_query, f"HTTP {status_code} from SearXNG")
            payload = json.loads(body.decode("utf-8"))
        except (HTTPError, URLError, OSError, TimeoutError) as exc:
            return self._degraded(normalized_query, str(exc))
        except (JSONDecodeError, UnicodeDecodeError) as exc:
            return self._degraded(normalized_query, f"Invalid JSON from SearXNG: {exc}")

        results = [self._normalize_result(item) for item in payload.get("results", []) if isinstance(item, dict)]
        return SearchProviderResponse(
            ok=True,
            query=normalized_query,
            results=results[: self.max_results],
            status="ok",
            raw=payload,
        )

    def _search_url(self, query: str, params: dict[str, str] | None) -> str:
        query_params = {"q": query, "format": "json", **self.default_params, **(params or {})}
        return f"{self.base_url}/search?{urlencode(query_params)}"

    def _normalize_result(self, item: dict[str, Any]) -> SearchResult:
        return SearchResult(
            title=str(item.get("title") or ""),
            url=str(item.get("url") or ""),
            snippet=str(item.get("content") or item.get("snippet") or ""),
            sources=self._normalize_sources(item),
            category=str(item.get("category") or ""),
            score=self._normalize_score(item.get("score")),
            published_at=item.get("publishedDate") or item.get("published_at"),
            raw=item,
        )

    def _normalize_sources(self, item: dict[str, Any]) -> list[str]:
        engines = item.get("engines")
        if isinstance(engines, list):
            return [str(engine) for engine in engines if engine]
        engine = item.get("engine")
        if engine:
            return [str(engine)]
        return []

    def _normalize_score(self, score: Any) -> float | None:
        if score is None:
            return None
        try:
            return float(score)
        except (TypeError, ValueError):
            return None

    def _degraded(self, query: str, error: str) -> SearchProviderResponse:
        return SearchProviderResponse(
            ok=False,
            query=query,
            results=[],
            status="degraded",
            error=error,
        )
