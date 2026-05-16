"""Provider health and circuit-breaker helpers."""
from __future__ import annotations

from datetime import timedelta

from django.utils import timezone

from .models import ProviderHealth


class ProviderCircuitOpen(RuntimeError):
    """Raised when a provider is in cooldown after repeated failures."""


def assert_provider_available(provider: str) -> None:
    health = ProviderHealth.objects.filter(provider=provider).first()
    if health is None:
        return
    if health.circuit_open_until and health.circuit_open_until > timezone.now():
        raise ProviderCircuitOpen(f"{provider} circuit is open until {health.circuit_open_until.isoformat()}")


def record_provider_success(provider: str) -> ProviderHealth:
    health, _ = ProviderHealth.objects.get_or_create(provider=provider)
    health.status = ProviderHealth.Status.OK
    health.failure_count = 0
    health.circuit_open_until = None
    health.last_error = ""
    health.checked_at = timezone.now()
    health.save(update_fields=["status", "failure_count", "circuit_open_until", "last_error", "checked_at", "updated_at"])
    return health


def record_provider_failure(
    provider: str,
    error: str,
    *,
    failure_threshold: int = 3,
    cooldown_seconds: int = 300,
) -> ProviderHealth:
    health, _ = ProviderHealth.objects.get_or_create(provider=provider)
    health.failure_count += 1
    health.status = ProviderHealth.Status.DEGRADED
    if health.failure_count >= failure_threshold:
        health.status = ProviderHealth.Status.DOWN
        health.circuit_open_until = timezone.now() + timedelta(seconds=cooldown_seconds)
    health.last_error = error[:4000]
    health.checked_at = timezone.now()
    health.save(update_fields=["status", "failure_count", "circuit_open_until", "last_error", "checked_at", "updated_at"])
    return health
