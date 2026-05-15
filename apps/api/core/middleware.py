"""Idempotency middleware skeleton."""
from __future__ import annotations

import hashlib
import json

from django.db import IntegrityError, transaction
from django.http import JsonResponse

from .models import IdempotencyKey, Workspace

ACTIVE_WORKSPACE_SESSION_KEY = "active_workspace_id"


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
        if not existing:
            try:
                with transaction.atomic():
                    existing, _created = IdempotencyKey.objects.get_or_create(**scope, defaults={"request_hash": body_hash})
            except IntegrityError:
                existing = IdempotencyKey.objects.filter(**scope).first()
            if existing and existing.request_hash != body_hash:
                return JsonResponse({"detail": "Idempotency-Key body mismatch"}, status=409)
            if existing and existing.response_status is not None:
                return JsonResponse(existing.response_body, status=existing.response_status, safe=False)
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
        return Workspace.objects.filter(id=workspace_id, owner=request.user).first()
