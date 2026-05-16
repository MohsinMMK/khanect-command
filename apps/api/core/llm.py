"""Bounded local LLM provider adapters."""
from __future__ import annotations

import json
import os
from dataclasses import dataclass, field
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434"
DEFAULT_OLLAMA_MODEL = "qwen3:1.7b"
DEFAULT_OLLAMA_TIMEOUT_SECONDS = 30
DEFAULT_OLLAMA_MAX_TOKENS = 256
DEFAULT_OLLAMA_MAX_RETRIES = 1


@dataclass(frozen=True)
class OllamaGenerationResult:
    ok: bool
    text: str = ""
    model: str = DEFAULT_OLLAMA_MODEL
    status: str = "degraded"
    error: str = ""
    status_code: int | None = None
    raw: dict[str, Any] = field(default_factory=dict)


class OllamaGenerationClient:
    """Small, bounded client for Ollama's non-streaming generation endpoint."""

    def __init__(
        self,
        *,
        base_url: str | None = None,
        model: str | None = None,
        timeout_seconds: int | float | None = None,
        max_tokens: int | None = None,
        options: dict[str, Any] | None = None,
        max_retries: int | None = None,
    ):
        self.base_url = (base_url or os.getenv("OLLAMA_BASE_URL") or DEFAULT_OLLAMA_BASE_URL).rstrip("/")
        self.model = model or os.getenv("LLM_MODEL") or DEFAULT_OLLAMA_MODEL
        self.timeout_seconds = timeout_seconds or int(
            os.getenv("OLLAMA_TIMEOUT_SECONDS", str(DEFAULT_OLLAMA_TIMEOUT_SECONDS))
        )
        self.max_tokens = max_tokens or int(os.getenv("OLLAMA_MAX_TOKENS", str(DEFAULT_OLLAMA_MAX_TOKENS)))
        self.max_retries = max(0, max_retries if max_retries is not None else int(os.getenv("OLLAMA_MAX_RETRIES", str(DEFAULT_OLLAMA_MAX_RETRIES))))
        self.options = dict(options or {})

    def generate(
        self,
        prompt: str,
        *,
        system: str | None = None,
        options: dict[str, Any] | None = None,
        max_tokens: int | None = None,
    ) -> OllamaGenerationResult:
        prompt = prompt.strip()
        if not prompt:
            return self._failure("prompt required")

        request_options = {**self.options, **(options or {})}
        request_options["num_predict"] = max_tokens or self.max_tokens
        payload: dict[str, Any] = {
            "model": self.model,
            "prompt": prompt,
            "stream": False,
            "options": request_options,
        }
        if system:
            payload["system"] = system

        request = Request(
            f"{self.base_url}/api/generate",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json", "Accept": "application/json"},
            method="POST",
        )

        attempt_errors: list[str] = []
        for attempt in range(self.max_retries + 1):
            try:
                with urlopen(request, timeout=self.timeout_seconds) as response:
                    status_code = getattr(response, "status", None)
                    body = response.read().decode("utf-8")
                break
            except HTTPError as exc:
                if exc.code < 500 or attempt >= self.max_retries:
                    return self._failure(self._with_attempts(self._http_error_message(exc), attempt_errors), status_code=exc.code)
                attempt_errors.append(self._http_error_message(exc))
            except (TimeoutError, URLError, OSError) as exc:
                if attempt >= self.max_retries:
                    return self._failure(self._with_attempts(str(exc), attempt_errors))
                attempt_errors.append(str(exc))

        try:
            data = json.loads(body)
        except json.JSONDecodeError as exc:
            return self._failure(f"invalid JSON from Ollama: {exc}", status_code=status_code)

        if status_code and status_code >= 400:
            return self._failure(self._response_error(data, f"HTTP {status_code}"), status_code=status_code, raw=data)

        error = str(data.get("error", "")).strip()
        if error:
            return self._failure(error, status_code=status_code, raw=data)

        text = str(data.get("response", "")).strip()
        if not text:
            return self._failure("Ollama returned empty response", status_code=status_code, raw=data)

        return OllamaGenerationResult(
            ok=True,
            text=text,
            model=str(data.get("model") or self.model),
            status="ok",
            status_code=status_code,
            raw=data,
        )

    def _failure(
        self,
        error: str,
        *,
        status_code: int | None = None,
        raw: dict[str, Any] | None = None,
    ) -> OllamaGenerationResult:
        return OllamaGenerationResult(
            ok=False,
            model=self.model,
            status="degraded",
            error=error,
            status_code=status_code,
            raw=raw or {},
        )

    @staticmethod
    def _with_attempts(error: str, previous_errors: list[str]) -> str:
        if not previous_errors:
            return error
        return f"{error} after {len(previous_errors) + 1} attempts"

    @staticmethod
    def _http_error_message(exc: HTTPError) -> str:
        body = exc.read().decode("utf-8", errors="replace")
        if not body:
            return f"HTTP {exc.code}: {exc.reason}"
        try:
            data = json.loads(body)
        except json.JSONDecodeError:
            return f"HTTP {exc.code}: {body}"
        return OllamaGenerationClient._response_error(data, f"HTTP {exc.code}")

    @staticmethod
    def _response_error(data: dict[str, Any], fallback: str) -> str:
        error = str(data.get("error", "")).strip()
        return f"{fallback}: {error}" if error else fallback
