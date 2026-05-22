"""Request logging and idempotency middleware."""
from __future__ import annotations

import hashlib
import json
import logging
import re
import string
import time
import uuid
from datetime import timedelta
from typing import Any

from django.core.serializers.json import DjangoJSONEncoder
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone

from .logging import duration_ms, emit_structured
from .models import IdempotencyKey, Workspace

ACTIVE_WORKSPACE_SESSION_KEY = "active_workspace_id"
request_logger = logging.getLogger("core.request")

IDEMPOTENCY_LOCK_SECONDS = 10 * 60
_REQUIRED_STATIC_PATHS = {"/api/transcript-segments/", "/api/audio-chunks/", "/api/artifacts/"}
_REQUIRED_MEETING_ACTION_RE = re.compile(r"^/api/meetings/[^/]+/(commands|generate|research|agentic-workflows)/$")
_KEY_CHARS = set(string.printable) - set(string.whitespace)


class RequestLoggingMiddleware:
    """Emit safe structured request logs with correlation id."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        started = time.perf_counter()
        request_id = request.headers.get("X-Request-Id") or uuid.uuid4().hex
        request.request_id = request_id
        try:
            response = self.get_response(request)
        except Exception:
            emit_structured(
                request_logger,
                logging.ERROR,
                "request.failed",
                request_id=request_id,
                method=request.method,
                path=request.path,
                user_id=str(request.user.id) if getattr(request, "user", None) and request.user.is_authenticated else None,
                workspace_id=request.headers.get("X-Workspace-Id") or request.session.get(ACTIVE_WORKSPACE_SESSION_KEY),
                duration_ms=duration_ms(started),
            )
            raise
        response["X-Request-Id"] = request_id
        emit_structured(
            request_logger,
            logging.INFO,
            "request.completed",
            request_id=request_id,
            method=request.method,
            path=request.path,
            status_code=response.status_code,
            user_id=str(request.user.id) if getattr(request, "user", None) and request.user.is_authenticated else None,
            workspace_id=request.headers.get("X-Workspace-Id") or request.session.get(ACTIVE_WORKSPACE_SESSION_KEY),
            idempotency_key_present=bool(request.headers.get("Idempotency-Key")),
            duration_ms=duration_ms(started),
        )
        return response


class IdempotencyMiddleware:
    """Reserve and replay scoped idempotency keys for mutating API requests."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.idempotency_required = self._is_required_path(request)
        request.idempotency_record = None
        request.idempotency_finalized = False

        raw_key = request.headers.get("Idempotency-Key")
        if request.method not in {"POST", "PUT", "PATCH"}:
            return self.get_response(request)
        if not raw_key:
            if request.idempotency_required:
                return JsonResponse({"detail": "Idempotency-Key header is required."}, status=428)
            return self.get_response(request)
        if not getattr(request, "user", None) or not request.user.is_authenticated:
            return self.get_response(request)

        key = self._validate_key(raw_key)
        if key is None:
            return JsonResponse({"detail": "Idempotency-Key must be 1-160 printable non-whitespace characters."}, status=400)

        workspace = self._active_workspace(request)
        if request.idempotency_required and workspace is None:
            return JsonResponse({"workspace": "Create or switch to a workspace first."}, status=400)

        body_hash = canonical_request_hash(request)
        scope = {
            "key": key,
            "user": request.user,
            "workspace": workspace,
            "method": request.method,
            "path": request.path[:300],
        }
        reservation = self._reserve(scope, body_hash)
        if reservation["status"] == "conflict":
            return JsonResponse({"detail": "Idempotency-Key body mismatch"}, status=409)
        if reservation["status"] == "replay":
            record = reservation["record"]
            return JsonResponse(record.response_body, status=record.response_status, safe=False)
        if reservation["status"] == "in_progress":
            return JsonResponse({"detail": "Idempotency-Key request is still in progress"}, status=409)

        request.idempotency_record = reservation["record"]
        try:
            response = self.get_response(request)
        except Exception:
            release_idempotency(request)
            raise
        self._finish_after_response(request, response)
        return response

    def _is_required_path(self, request) -> bool:
        if request.method != "POST":
            return False
        return request.path in _REQUIRED_STATIC_PATHS or bool(_REQUIRED_MEETING_ACTION_RE.match(request.path))

    def _validate_key(self, raw_key: str) -> str | None:
        key = raw_key.strip()
        if not key or len(key) > 160:
            return None
        if any(char not in _KEY_CHARS for char in key):
            return None
        return key

    def _reserve(self, scope: dict[str, Any], body_hash: str) -> dict[str, Any]:
        now = timezone.now()
        lock_until = now + timedelta(seconds=IDEMPOTENCY_LOCK_SECONDS)
        try:
            with transaction.atomic():
                record = IdempotencyKey.objects.select_for_update().filter(**scope).first()
                if record is None:
                    record = IdempotencyKey.objects.create(**scope, request_hash=body_hash, locked_until=lock_until)
                    return {"status": "reserved", "record": record}
                if record.request_hash != body_hash:
                    return {"status": "conflict", "record": record}
                if record.response_status is not None:
                    return {"status": "replay", "record": record}
                if record.locked_until and record.locked_until > now:
                    return {"status": "in_progress", "record": record}
                record.locked_until = lock_until
                record.save(update_fields=["locked_until", "updated_at"])
                return {"status": "reserved", "record": record}
        except IntegrityError:
            with transaction.atomic():
                record = IdempotencyKey.objects.select_for_update().filter(**scope).first()
                if record and record.request_hash == body_hash and record.response_status is not None:
                    return {"status": "replay", "record": record}
                if record and record.request_hash != body_hash:
                    return {"status": "conflict", "record": record}
                return {"status": "in_progress", "record": record}

    def _finish_after_response(self, request, response) -> None:
        record = getattr(request, "idempotency_record", None)
        if not record or getattr(request, "idempotency_finalized", False):
            return
        if request.idempotency_required:
            if response.status_code >= 500 or response.status_code >= 400:
                release_idempotency(request)
            elif response.get("Content-Type", "").startswith("application/json"):
                finalize_idempotency(request, response.status_code, _response_json(response))
            return
        if response.status_code >= 500:
            release_idempotency(request)
            return
        if response.get("Content-Type", "").startswith("application/json"):
            finalize_idempotency(request, response.status_code, _response_json(response))

    def _active_workspace(self, request):
        workspace_id = request.headers.get("X-Workspace-Id") or request.session.get(ACTIVE_WORKSPACE_SESSION_KEY)
        if not workspace_id:
            return None
        return Workspace.objects.filter(Q(owner=request.user) | Q(memberships__user=request.user), id=workspace_id).distinct().first()


def canonical_request_hash(request) -> str:
    content_type = (request.content_type or "").split(";", 1)[0].lower()
    payload: dict[str, Any] = {
        "method": request.method,
        "path": request.path,
        "query": sorted((key, request.GET.getlist(key)) for key in request.GET),
        "content_type": content_type,
    }
    if content_type == "application/json":
        try:
            payload["body"] = json.loads((request.body or b"").decode(request.encoding or "utf-8"))
        except (UnicodeDecodeError, ValueError):
            payload["body_sha256"] = hashlib.sha256(request.body or b"").hexdigest()
    elif content_type.startswith("multipart/"):
        payload["form"] = sorted((key, request.POST.getlist(key)) for key in request.POST)
        files = []
        for key in sorted(request.FILES):
            for file_obj in request.FILES.getlist(key):
                files.append(_file_digest(key, file_obj))
        payload["files"] = files
    else:
        payload["body_sha256"] = hashlib.sha256(request.body or b"").hexdigest()
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def _file_digest(field_name: str, file_obj) -> dict[str, Any]:
    position = None
    try:
        position = file_obj.tell()
    except (AttributeError, OSError):
        position = None
    digest = hashlib.sha256()
    for chunk in file_obj.chunks():
        digest.update(chunk)
    try:
        file_obj.seek(position or 0)
    except (AttributeError, OSError):
        pass
    return {"field": field_name, "name": file_obj.name, "size": file_obj.size, "sha256": digest.hexdigest()}


def _response_json(response) -> Any:
    try:
        return json.loads(response.content.decode(response.charset or "utf-8"))
    except (UnicodeDecodeError, ValueError, AttributeError):
        return {}


def finalize_idempotency(request, status_code: int, body: Any) -> None:
    record = getattr(request, "idempotency_record", None)
    if not record:
        return
    record.response_status = status_code
    record.response_body = json.loads(json.dumps(body, cls=DjangoJSONEncoder))
    record.locked_until = None
    record.save(update_fields=["response_status", "response_body", "locked_until", "updated_at"])
    request.idempotency_finalized = True


def release_idempotency(request) -> None:
    record = getattr(request, "idempotency_record", None)
    if not record or record.response_status is not None:
        return
    record.delete()
    request.idempotency_record = None
    request.idempotency_finalized = True
