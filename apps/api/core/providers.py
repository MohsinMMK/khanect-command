"""Provider interfaces and CPU-safe placeholders."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ProviderResult:
    ok: bool
    data: dict
    error: str = ""


class ProviderUnavailable(RuntimeError):
    pass


class FasterWhisperProvider:
    name = "faster-whisper"
    model = "tiny.en"

    def transcribe_chunk(self, storage_path: str) -> ProviderResult:
        return ProviderResult(False, {"storage_path": storage_path}, "STT worker not installed in skeleton")


class OllamaProvider:
    name = "ollama"
    model = "qwen3:1.7b"

    def generate(self, prompt: str) -> ProviderResult:
        if not prompt.strip():
            return ProviderResult(False, {}, "prompt required")
        return ProviderResult(True, {"text": "Local Ollama adapter placeholder", "model": self.model})


class SearxngProvider:
    name = "searxng"

    def search(self, query: str) -> ProviderResult:
        if not query.strip():
            return ProviderResult(False, {}, "query required")
        return ProviderResult(True, {"results": [], "query": query})
