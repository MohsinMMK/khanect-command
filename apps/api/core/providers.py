"""Provider interfaces."""
from __future__ import annotations

import json
import logging
import time
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlparse

from django.conf import settings

from .llm import OllamaGenerationClient
from .logging import duration_ms, emit_structured
from .search import SearxngSearchProvider

provider_logger = logging.getLogger("core.provider")


def _base_url_host(base_url: str) -> str:
    parsed = urlparse(base_url)
    return parsed.netloc or parsed.path


@dataclass(frozen=True)
class ProviderResult:
    ok: bool
    data: dict
    error: str = ""


class ProviderUnavailable(RuntimeError):
    pass


class FasterWhisperProvider:
    name = "faster-whisper"

    def __init__(
        self,
        *,
        model: str | None = None,
        device: str | None = None,
        compute_type: str | None = None,
        beam_size: int | None = None,
        language: str | None = None,
        max_retries: int | None = None,
    ):
        self.model = model or settings.FASTER_WHISPER_MODEL
        self.device = device or settings.FASTER_WHISPER_DEVICE
        self.compute_type = compute_type or settings.FASTER_WHISPER_COMPUTE_TYPE
        self.beam_size = beam_size or settings.FASTER_WHISPER_BEAM_SIZE
        self.language = language or settings.FASTER_WHISPER_LANGUAGE
        self.max_retries = max_retries if max_retries is not None else settings.STT_PROVIDER_MAX_RETRIES

    def transcribe_chunk(self, storage_path: str) -> ProviderResult:
        started = time.perf_counter()
        attempts = max(0, self.max_retries) + 1
        emit_structured(provider_logger, logging.INFO, "provider.call.started", provider=self.name, operation="transcribe", model=self.model, max_retries=self.max_retries)
        last_error = ""
        for attempt in range(attempts):
            try:
                from faster_whisper import WhisperModel

                model = WhisperModel(self.model, device=self.device, compute_type=self.compute_type)
                segments, info = model.transcribe(storage_path, beam_size=self.beam_size, language=self.language)
                segment_rows = [
                    {"start": segment.start, "end": segment.end, "text": segment.text.strip()}
                    for segment in segments
                    if segment.text.strip()
                ]
                text = " ".join(segment["text"] for segment in segment_rows).strip()
                result = ProviderResult(
                    True,
                    {
                        "storage_path": storage_path,
                        "model": self.model,
                        "text": text,
                        "language": getattr(info, "language", self.language),
                        "language_probability": getattr(info, "language_probability", None),
                        "duration": getattr(info, "duration", None),
                        "segments": segment_rows,
                    },
                )
                emit_structured(provider_logger, logging.INFO, "provider.call.completed", provider=self.name, operation="transcribe", model=self.model, ok=True, duration_ms=duration_ms(started), retry_count=attempt, segment_count=len(segment_rows))
                return result
            except Exception as exc:
                last_error = str(exc)
                if attempt >= attempts - 1:
                    break
        if attempts > 1:
            last_error = f"{last_error} after {attempts} attempts"
        emit_structured(provider_logger, logging.WARNING, "provider.call.failed", provider=self.name, operation="transcribe", model=self.model, ok=False, duration_ms=duration_ms(started), retry_count=max(0, attempts - 1), error=last_error)
        return ProviderResult(False, {"storage_path": storage_path, "model": self.model}, last_error)


class OllamaProvider:
    name = "ollama"

    def __init__(
        self,
        *,
        base_url: str | None = None,
        model: str | None = None,
        timeout_seconds: int | None = None,
        num_predict: int | None = None,
        max_retries: int | None = None,
    ):
        self.base_url = (base_url or settings.OLLAMA_BASE_URL).rstrip("/")
        self.model = model or settings.OLLAMA_MODEL
        self.timeout_seconds = timeout_seconds or settings.PROVIDER_TIMEOUT_SECONDS
        self.num_predict = num_predict or settings.OLLAMA_NUM_PREDICT
        self.max_retries = max_retries if max_retries is not None else settings.PROVIDER_MAX_RETRIES

    def generate(self, prompt: str) -> ProviderResult:
        started = time.perf_counter()
        emit_structured(provider_logger, logging.INFO, "provider.call.started", provider=self.name, operation="generate", model=self.model, base_url_host=_base_url_host(self.base_url), max_retries=self.max_retries)
        result = OllamaGenerationClient(
            base_url=self.base_url,
            model=self.model,
            timeout_seconds=self.timeout_seconds,
            max_tokens=self.num_predict,
            max_retries=self.max_retries,
        ).generate(prompt)
        payload = ProviderResult(
            result.ok,
            {
                "text": result.text,
                "model": result.model,
                "status": result.status,
                "status_code": result.status_code,
                "raw": result.raw,
            },
            result.error,
        )
        emit_structured(provider_logger, logging.INFO if payload.ok else logging.WARNING, "provider.call.completed" if payload.ok else "provider.call.failed", provider=self.name, operation="generate", model=self.model, base_url_host=_base_url_host(self.base_url), ok=payload.ok, duration_ms=duration_ms(started), status=result.status, status_code=result.status_code, error=payload.error)
        return payload


class OpenAIProvider:
    name = "openai"

    def __init__(self, *, api_key: str, model: str, timeout_seconds: int | None = None):
        self.api_key = api_key
        self.model = model
        self.timeout_seconds = timeout_seconds or settings.OPENAI_REQUEST_TIMEOUT_SECONDS

    def summarize(self, prompt: str, *, safety_identifier: str = "") -> ProviderResult:
        started = time.perf_counter()
        emit_structured(provider_logger, logging.INFO, "provider.call.started", provider=self.name, operation="summary", model=self.model)
        schema: dict[str, Any] = {
            "type": "object",
            "properties": {
                "summary_text": {"type": "string"},
                "key_points": {"type": "array", "items": {"type": "string"}},
                "open_questions": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["summary_text", "key_points", "open_questions"],
            "additionalProperties": False,
        }
        try:
            from openai import OpenAI

            client = OpenAI(api_key=self.api_key, timeout=self.timeout_seconds)
            response = client.responses.create(
                model=self.model,
                store=settings.OPENAI_STORE_RESPONSES,
                input=[
                    {"role": "developer", "content": "Return strict JSON matching the provided schema. Do not invent facts."},
                    {"role": "user", "content": prompt},
                ],
                text={"format": {"type": "json_schema", "name": "meeting_summary", "schema": schema, "strict": True}},
                user=safety_identifier or None,
            )
            text = getattr(response, "output_text", "") or ""
            data = json.loads(text) if text else {}
            result = ProviderResult(True, {"text": text, "json": data, "model": self.model, "status": "ok", "status_code": 200}, "")
            emit_structured(provider_logger, logging.INFO, "provider.call.completed", provider=self.name, operation="summary", model=self.model, ok=True, duration_ms=duration_ms(started))
            return result
        except Exception as exc:
            error = str(exc)
            emit_structured(provider_logger, logging.WARNING, "provider.call.failed", provider=self.name, operation="summary", model=self.model, ok=False, duration_ms=duration_ms(started), error=error)
            return ProviderResult(False, {"model": self.model}, error)

    def test_connection(self) -> ProviderResult:
        return self.summarize("Return a minimal JSON meeting summary for connection validation.", safety_identifier="provider-test")


class SearxngProvider:
    name = "searxng"

    def __init__(
        self,
        *,
        base_url: str | None = None,
        timeout_seconds: int | None = None,
        max_results: int | None = None,
        language: str | None = None,
        max_retries: int | None = None,
    ):
        self.base_url = (base_url or settings.SEARXNG_BASE_URL).rstrip("/")
        self.timeout_seconds = timeout_seconds or settings.PROVIDER_TIMEOUT_SECONDS
        self.max_results = max_results or settings.SEARXNG_MAX_RESULTS
        self.language = language or settings.SEARXNG_LANGUAGE
        self.max_retries = max_retries if max_retries is not None else settings.PROVIDER_MAX_RETRIES

    def search(self, query: str, *, max_results: int | None = None) -> ProviderResult:
        started = time.perf_counter()
        bounded_results = max(1, min(max_results or self.max_results, 10))
        emit_structured(provider_logger, logging.INFO, "provider.call.started", provider=self.name, operation="search", base_url_host=_base_url_host(self.base_url), max_results=bounded_results, max_retries=self.max_retries)
        result = SearxngSearchProvider(
            base_url=self.base_url,
            timeout_seconds=self.timeout_seconds,
            max_results=bounded_results,
            default_params={"language": self.language},
            max_retries=self.max_retries,
        ).search(query)
        payload = ProviderResult(
            result.ok,
            {
                "query": result.query,
                "results": [
                    {
                        "title": item.title,
                        "url": item.url,
                        "content": item.snippet,
                        "source": ", ".join(item.sources) if item.sources else "searxng",
                        "category": item.category,
                        "score": item.score,
                        "published_at": item.published_at,
                    }
                    for item in result.results
                    if item.title and item.url
                ],
                "result_count": len(result.results),
                "status": result.status,
            },
            result.error,
        )
        emit_structured(provider_logger, logging.INFO if payload.ok else logging.WARNING, "provider.call.completed" if payload.ok else "provider.call.failed", provider=self.name, operation="search", base_url_host=_base_url_host(self.base_url), ok=payload.ok, duration_ms=duration_ms(started), status=result.status, result_count=len(result.results), error=payload.error)
        return payload
