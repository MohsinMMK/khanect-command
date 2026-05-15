"""Core API views."""
from __future__ import annotations

from django.db import connection
from django.http import JsonResponse


def health(_request):
    """Return basic service dependency health."""
    db_ok = False
    try:
        with connection.cursor() as cursor:
            cursor.execute("select 1")
            db_ok = cursor.fetchone()[0] == 1
    except Exception:
        db_ok = False

    status = 200 if db_ok else 503
    return JsonResponse(
        {
            "service": "meeting-ai-api",
            "status": "ok" if db_ok else "degraded",
            "dependencies": {"database": "ok" if db_ok else "down"},
        },
        status=status,
    )
