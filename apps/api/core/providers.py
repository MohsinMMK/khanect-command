"""Provider interfaces."""
from __future__ import annotations

from dataclasses import dataclass

from django.conf import settings

from .llm import OllamaGenerationClient
from .search import SearxngSearchProvider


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
    ):
        self.model = model or settings.FASTER_WHISPER_MODEL
        self.device = device or settings.FASTER_WHISPER_DEVICE
        self.compute_type = compute_type or settings.FASTER_WHISPER_COMPUTE_TYPE
        self.beam_size = beam_size or settings.FASTER_WHISPER_BEAM_SIZE
        self.language = language or settings.FASTER_WHISPER_LANGUAGE

    def transcribe_chunk(self, storage_path: str) -> ProviderResult:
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
            return ProviderResult(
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
        except Exception as exc:
            return ProviderResult(False, {"storage_path": storage_path, "model": self.model}, str(exc))


class OllamaProvider:
    name = "ollama"

    def __init__(
        self,
        *,
        base_url: str | None = None,
        model: str | None = None,
        timeout_seconds: int | None = None,
        num_predict: int | None = None,
    ):
        self.base_url = (base_url or settings.OLLAMA_BASE_URL).rstrip("/")
        self.model = model or settings.OLLAMA_MODEL
        self.timeout_seconds = timeout_seconds or settings.PROVIDER_TIMEOUT_SECONDS
        self.num_predict = num_predict or settings.OLLAMA_NUM_PREDICT

    def generate(self, prompt: str) -> ProviderResult:
        result = OllamaGenerationClient(
            base_url=self.base_url,
            model=self.model,
            timeout_seconds=self.timeout_seconds,
            max_tokens=self.num_predict,
        ).generate(prompt)
        return ProviderResult(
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


class SearxngProvider:
    name = "searxng"

    def __init__(
        self,
        *,
        base_url: str | None = None,
        timeout_seconds: int | None = None,
        max_results: int | None = None,
        language: str | None = None,
    ):
        self.base_url = (base_url or settings.SEARXNG_BASE_URL).rstrip("/")
        self.timeout_seconds = timeout_seconds or settings.PROVIDER_TIMEOUT_SECONDS
        self.max_results = max_results or settings.SEARXNG_MAX_RESULTS
        self.language = language or settings.SEARXNG_LANGUAGE

    def search(self, query: str, *, max_results: int | None = None) -> ProviderResult:
        result = SearxngSearchProvider(
            base_url=self.base_url,
            timeout_seconds=self.timeout_seconds,
            max_results=max(1, min(max_results or self.max_results, 10)),
            default_params={"language": self.language},
        ).search(query)
        return ProviderResult(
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
