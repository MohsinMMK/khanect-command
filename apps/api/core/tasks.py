"""Celery task placeholders."""
from __future__ import annotations

from config.celery import app


@app.task(name="core.health_probe")
def health_probe() -> str:
    return "ok"
