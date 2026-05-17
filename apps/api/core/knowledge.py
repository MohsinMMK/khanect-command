"""Context embedding and pre-meeting brief helpers."""
from __future__ import annotations

import hashlib
from functools import lru_cache

from django.conf import settings

EMBEDDING_DIMENSIONS = 384


@lru_cache(maxsize=1)
def embedding_model():
    from fastembed import TextEmbedding

    return TextEmbedding(model_name=settings.EMBEDDING_MODEL)


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    vectors = embedding_model().passage_embed(texts)
    return [_normalize_vector(vector) for vector in vectors]


def embed_query(text: str) -> list[float]:
    vector = next(embedding_model().query_embed(text))
    return _normalize_vector(vector)


def fallback_embedding(text: str) -> list[float]:
    """Stable local vector used when live embeddings are disabled or unavailable."""

    vector = [0.0] * EMBEDDING_DIMENSIONS
    terms = [term.lower() for term in text.split() if term.strip()]
    if not terms:
        return vector
    for term in terms:
        digest = hashlib.sha256(term.encode("utf-8")).digest()
        index = int.from_bytes(digest[:2], "big") % EMBEDDING_DIMENSIONS
        vector[index] += 1.0
    magnitude = sum(value * value for value in vector) ** 0.5 or 1.0
    return [value / magnitude for value in vector]


def build_pre_meeting_brief(*, title: str, chunks: list[str]) -> str:
    clean_chunks = [" ".join(chunk.split()) for chunk in chunks if chunk.strip()]
    if not clean_chunks:
        return f"{title}: No readable context was found."
    bullets = "\n".join(f"- {chunk[:220]}" for chunk in clean_chunks[:5])
    return f"{title} pre-meeting brief\n\nKey context:\n{bullets}"


def _normalize_vector(vector) -> list[float]:
    if hasattr(vector, "tolist"):
        vector = vector.tolist()
    values = [float(item) for item in vector]
    if len(values) != EMBEDDING_DIMENSIONS:
        raise ValueError(f"embedding dimension mismatch: expected {EMBEDDING_DIMENSIONS}, got {len(values)}")
    return values
