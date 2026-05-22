"""Provider health and circuit-breaker helpers."""
from __future__ import annotations

import logging
from datetime import timedelta

from django.utils import timezone

from .logging import emit_structured, safe_error
from .models import ProviderHealth

provider_logger = logging.getLogger("core.provider")


class ProviderCircuitOpen(RuntimeError):
    """Raised when a provider is in cooldown after repeated failures."""


def provider_unavailable_message(provider: str) -> str:
    return f"{provider} provider temporarily unavailable"


def safe_provider_error(error: object) -> str:
    return safe_error(error)


def assert_provider_available(provider: str) -> None:
    health = ProviderHealth.objects.filter(provider=provider).first()
    if health is None:
        return
    if health.circuit_open_until and health.circuit_open_until > timezone.now():
        emit_structured(
            provider_logger,
            logging.WARNING,
            "provider.circuit_open",
            provider=provider,
            status=health.status,
            failure_count=health.failure_count,
            circuit_open_until=health.circuit_open_until,
        )
        raise ProviderCircuitOpen(f"{provider} circuit is open until {health.circuit_open_until.isoformat()}")


def record_provider_success(provider: str) -> ProviderHealth:
    health, _ = ProviderHealth.objects.get_or_create(provider=provider)
    health.status = ProviderHealth.Status.OK
    health.failure_count = 0
    health.circuit_open_until = None
    health.last_error = ""
    health.checked_at = timezone.now()
    health.save(update_fields=["status", "failure_count", "circuit_open_until", "last_error", "checked_at", "updated_at"])
    emit_structured(provider_logger, logging.INFO, "provider.success", provider=provider, status=health.status, failure_count=health.failure_count)
    return health


def record_provider_failure(
    provider: str,
    error: str,
    *,
    failure_threshold: int | None = None,
    cooldown_seconds: int | None = None,
) -> ProviderHealth:
    from django.conf import settings

    failure_threshold = max(1, settings.PROVIDER_FAILURE_THRESHOLD if failure_threshold is None else failure_threshold)
    cooldown_seconds = max(1, settings.PROVIDER_COOLDOWN_SECONDS if cooldown_seconds is None else cooldown_seconds)
    health, _ = ProviderHealth.objects.get_or_create(provider=provider)
    health.failure_count += 1
    health.status = ProviderHealth.Status.DEGRADED
    if health.failure_count >= failure_threshold:
        health.status = ProviderHealth.Status.DOWN
        health.circuit_open_until = timezone.now() + timedelta(seconds=cooldown_seconds)
    health.last_error = safe_provider_error(error)[:4000]
    health.checked_at = timezone.now()
    health.save(update_fields=["status", "failure_count", "circuit_open_until", "last_error", "checked_at", "updated_at"])
    emit_structured(
        provider_logger,
        logging.WARNING,
        "provider.failure",
        provider=provider,
        status=health.status,
        failure_count=health.failure_count,
        failure_threshold=failure_threshold,
        cooldown_seconds=cooldown_seconds,
        circuit_open_until=health.circuit_open_until,
        error=health.last_error,
    )
    return health
