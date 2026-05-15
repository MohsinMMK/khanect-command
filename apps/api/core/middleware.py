"""Idempotency middleware skeleton."""
from __future__ import annotations

import hashlib

from django.http import JsonResponse

from .models import IdempotencyKey, Workspace


class IdempotencyMiddleware:
    """Cache safe repeated mutating requests by Idempotency-Key.

    MVP behavior stores key/hash and rejects mismatched duplicate bodies.
    Full response replay arrives in reliability hardening phase.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        key = request.headers.get("Idempotency-Key")
        if request.method not in {"POST", "PUT", "PATCH"} or not key:
            return self.get_response(request)
        body_hash = hashlib.sha256(request.body or b"").hexdigest()
        existing = IdempotencyKey.objects.filter(key=key).first()
        if existing and existing.request_hash != body_hash:
            return JsonResponse({"detail": "Idempotency-Key body mismatch"}, status=409)
        if not existing:
            workspace = None
            workspace_id = request.POST.get("workspace") or request.GET.get("workspace")
            if workspace_id:
                workspace = Workspace.objects.filter(id=workspace_id).first()
            IdempotencyKey.objects.create(key=key, request_hash=body_hash, workspace=workspace)
        return self.get_response(request)
