"""Idempotency middleware skeleton."""
from __future__ import annotations

import hashlib
import json
import logging
import time
import uuid

from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import JsonResponse

from .logging import duration_ms, emit_structured
from .models import IdempotencyKey, Workspace

ACTIVE_WORKSPACE_SESSION_KEY = "active_workspace_id"
request_logger = logging.getLogger("core.request")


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
    """Cache safe repeated mutating requests by scoped Idempotency-Key.

    Phase 11 binds keys to authenticated user, active workspace, method, and path.
    Full response replay remains deferred; mismatched duplicate bodies are rejected.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        key = request.headers.get("Idempotency-Key")
        if request.method not in {"POST", "PUT", "PATCH"} or not key:
            return self.get_response(request)
        if not getattr(request, "user", None) or not request.user.is_authenticated:
            return self.get_response(request)

        workspace = self._active_workspace(request)
        body_hash = hashlib.sha256(request.body or b"").hexdigest()
        scope = {
            "key": key,
            "user": request.user,
            "workspace": workspace,
            "method": request.method,
            "path": request.path[:300],
        }
        existing = IdempotencyKey.objects.filter(**scope).first()
        if existing and existing.request_hash != body_hash:
            return JsonResponse({"detail": "Idempotency-Key body mismatch"}, status=409)
        if existing and existing.response_status is not None:
            return JsonResponse(existing.response_body, status=existing.response_status, safe=False)
        if existing:
            return JsonResponse({"detail": "Idempotency-Key request is still in progress"}, status=409)
        created = False
        if not existing:
            try:
                with transaction.atomic():
                    existing, created = IdempotencyKey.objects.get_or_create(**scope, defaults={"request_hash": body_hash})
            except IntegrityError:
                existing = IdempotencyKey.objects.filter(**scope).first()
            if existing and existing.request_hash != body_hash:
                return JsonResponse({"detail": "Idempotency-Key body mismatch"}, status=409)
            if existing and existing.response_status is not None:
                return JsonResponse(existing.response_body, status=existing.response_status, safe=False)
            if existing and not created:
                return JsonResponse({"detail": "Idempotency-Key request is still in progress"}, status=409)
        response = self.get_response(request)
        if existing and response.get("Content-Type", "").startswith("application/json"):
            try:
                existing.response_status = response.status_code
                existing.response_body = json.loads(response.content.decode(response.charset or "utf-8"))
                existing.save(update_fields=["response_status", "response_body", "updated_at"])
            except (UnicodeDecodeError, ValueError, AttributeError):
                pass
        return response

    def _active_workspace(self, request):
        workspace_id = request.headers.get("X-Workspace-Id") or request.session.get(ACTIVE_WORKSPACE_SESSION_KEY)
        if not workspace_id:
            return None
        return Workspace.objects.filter(Q(owner=request.user) | Q(memberships__user=request.user), id=workspace_id).distinct().first()
