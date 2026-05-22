"""Structured logging helpers for operational visibility."""
from __future__ import annotations

import json
import logging
import re
import time
import uuid
from datetime import date, datetime, timezone as datetime_timezone
from decimal import Decimal
from typing import Any

SENSITIVE_KEYS = {"password", "token", "secret", "authorization", "cookie", "prompt", "raw", "storage_path", "query", "command_text", "text", "content", "body"}
MAX_TEXT = 500
SENSITIVE_PATTERNS = [
    re.compile(r"(/[^\s'\"]+){2,}"),
    re.compile(r"[A-Za-z]:\\\\[^\s'\"]+"),
    re.compile(r"(Bearer\s+)[A-Za-z0-9._~+/-]+=*", re.IGNORECASE),
    re.compile(r"([?&](?:token|key|secret|password)=)[^\s&]+", re.IGNORECASE),
    re.compile(r"\b(prompt|query|command_text|storage_path|raw|body|content)\s*[:=]\s*[^\n;]+", re.IGNORECASE),
]


class JsonLogFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "level": record.levelname.lower(),
            "logger": record.name,
            "message": record.getMessage(),
            "timestamp": datetime.now(datetime_timezone.utc).replace(tzinfo=None).isoformat(timespec="milliseconds") + "Z",
        }
        event = getattr(record, "event", None)
        if event:
            payload["event"] = event
        fields = getattr(record, "fields", None)
        if isinstance(fields, dict):
            payload.update(sanitize_log_value(fields))
        if record.exc_info:
            payload["exc_info"] = self.formatException(record.exc_info)
        return json.dumps(payload, sort_keys=True, separators=(",", ":"))


def emit_structured(logger: logging.Logger, level: int, event: str, **fields: Any) -> None:
    logger.log(level, event, extra={"event": event, "fields": sanitize_log_value(fields)})


def sanitize_log_value(value: Any) -> Any:
    if isinstance(value, dict):
        clean: dict[str, Any] = {}
        for key, item in value.items():
            key_s = str(key)
            if key_s.lower() in SENSITIVE_KEYS:
                clean[key_s] = "[redacted]"
            elif key_s.lower() == "error":
                clean[key_s] = safe_error(item)
            else:
                clean[key_s] = sanitize_log_value(item)
        return clean
    if isinstance(value, (list, tuple)):
        return [sanitize_log_value(item) for item in value[:50]]
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, uuid.UUID):
        return str(value)
    if isinstance(value, str):
        return value if len(value) <= MAX_TEXT else value[:MAX_TEXT] + "…"
    if isinstance(value, (int, float, bool)) or value is None:
        return value
    return str(value)[:MAX_TEXT]


def safe_error(value: Any) -> str:
    text = str(value)
    for pattern in SENSITIVE_PATTERNS:
        text = pattern.sub(lambda match: (match.group(1) if match.lastindex else "") + "[redacted]", text)
    return text if len(text) <= MAX_TEXT else text[:MAX_TEXT] + "…"


def duration_ms(start: float) -> int:
    return max(0, int((time.perf_counter() - start) * 1000))
