from __future__ import annotations

import os
import re
from dataclasses import dataclass

from django.core.management.base import BaseCommand, CommandError


DEV_SECRET = "local-dev-not-for-production"
DEV_DB_PASSWORD = "meeting_ai_dev"
LOCAL_HOSTS = {"localhost", "127.0.0.1", "api", "web", "0.0.0.0"}
TRUE_VALUES = {"1", "true", "yes", "on"}
SECRET_PLACEHOLDER_MARKERS = {"placeholder", "replace", "changeme", "change-me", "example", "dummy", "default", "dev", "test", "your-", "todo"}


@dataclass(frozen=True)
class ValidationResult:
    errors: list[str]
    warnings: list[str]


def env_bool(name: str, default: bool = False) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in TRUE_VALUES


def env_csv(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


def env_int(name: str, default: int = 0) -> tuple[int, bool]:
    raw = os.getenv(name)
    if raw is None:
        return default, True
    try:
        return int(raw), True
    except ValueError:
        return default, False


def _redacted(name: str) -> str:
    return f"{name}=<redacted>"


def validate_environment(*, domain: str | None = None, strict: bool = False) -> ValidationResult:
    errors: list[str] = []
    warnings: list[str] = []

    debug = env_bool("DJANGO_DEBUG", True)
    secret = os.getenv("DJANGO_SECRET_KEY", DEV_SECRET)
    allowed_hosts = env_csv("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,api")
    csrf_origins = env_csv("DJANGO_CSRF_TRUSTED_ORIGINS")
    channel_layer = os.getenv("CHANNEL_LAYER_BACKEND", "memory").strip().lower()
    db_password = os.getenv("POSTGRES_PASSWORD", DEV_DB_PASSWORD)

    if debug:
        errors.append("DJANGO_DEBUG must be 0/false for production.")

    secret_lower = secret.lower()
    if (
        not secret
        or secret == DEV_SECRET
        or len(secret) < 32
        or any(marker in secret_lower for marker in SECRET_PLACEHOLDER_MARKERS)
        or secret_lower in {"secret", "secret-key", "django-secret-key"}
    ):
        errors.append(f"DJANGO_SECRET_KEY is unsafe ({_redacted('DJANGO_SECRET_KEY')}).")

    if not allowed_hosts:
        errors.append("DJANGO_ALLOWED_HOSTS must include final public host.")
    if "*" in allowed_hosts:
        errors.append("DJANGO_ALLOWED_HOSTS must not contain wildcard '*'.")
    if allowed_hosts and set(allowed_hosts).issubset(LOCAL_HOSTS):
        errors.append("DJANGO_ALLOWED_HOSTS is local-only; add final public host.")
    if domain and domain not in allowed_hosts:
        errors.append(f"DJANGO_ALLOWED_HOSTS must include {domain}.")

    http_origins = [origin for origin in csrf_origins if origin.startswith("http://") and "localhost" not in origin and "127.0.0.1" not in origin]
    if http_origins:
        errors.append("DJANGO_CSRF_TRUSTED_ORIGINS must use HTTPS for public origins.")
    if domain and f"https://{domain}" not in csrf_origins:
        errors.append(f"DJANGO_CSRF_TRUSTED_ORIGINS must include https://{domain}.")

    if strict:
        if not env_bool("SESSION_COOKIE_SECURE", False):
            errors.append("SESSION_COOKIE_SECURE must be enabled for public HTTPS.")
        if not env_bool("CSRF_COOKIE_SECURE", False):
            errors.append("CSRF_COOKIE_SECURE must be enabled for public HTTPS.")
        if not env_bool("DJANGO_SECURE_PROXY_SSL_HEADER", False):
            errors.append("DJANGO_SECURE_PROXY_SSL_HEADER must be enabled behind HTTPS reverse proxy.")
        if channel_layer != "redis":
            errors.append("CHANNEL_LAYER_BACKEND must be redis for public WebSocket reliability.")

    if db_password == DEV_DB_PASSWORD or len(db_password) < 16:
        errors.append(f"POSTGRES_PASSWORD is unsafe ({_redacted('POSTGRES_PASSWORD')}).")

    status_policy = os.getenv("STATUS_ENDPOINT_PUBLIC", "").strip().lower()
    if status_policy not in {"public", "proxy-restricted", "auth-required"}:
        warnings.append("Record STATUS_ENDPOINT_PUBLIC as public, proxy-restricted, or auth-required before exposure.")

    hsts_seconds, hsts_valid = env_int("SECURE_HSTS_SECONDS", 0)
    if not hsts_valid:
        errors.append("SECURE_HSTS_SECONDS must be an integer.")
    if env_bool("SECURE_HSTS_PRELOAD", False) and hsts_seconds < 31536000:
        errors.append("SECURE_HSTS_PRELOAD requires SECURE_HSTS_SECONDS >= 31536000.")

    rate_limit = os.getenv("PUBLIC_RATE_LIMIT_POLICY", "").strip()
    if strict and not rate_limit:
        warnings.append("PUBLIC_RATE_LIMIT_POLICY not recorded; checklist must capture accepted rate-limit approach.")

    if re.search(r"\s", domain or ""):
        errors.append("domain must not contain whitespace.")

    return ValidationResult(errors=errors, warnings=warnings)


class Command(BaseCommand):
    help = "Validate production security environment before public exposure. Prints no secret values."

    def add_arguments(self, parser):
        parser.add_argument("--domain", help="Expected public domain, e.g. app.example.com")
        parser.add_argument("--strict", action="store_true", help="Require public HTTPS and Redis channel settings")

    def handle(self, *args, **options):
        result = validate_environment(domain=options.get("domain"), strict=options.get("strict", False))
        for warning in result.warnings:
            self.stdout.write(self.style.WARNING(f"WARN: {warning}"))
        if result.errors:
            for error in result.errors:
                self.stderr.write(self.style.ERROR(f"ERROR: {error}"))
            raise CommandError(f"production env validation failed with {len(result.errors)} error(s)")
        self.stdout.write(self.style.SUCCESS("production env validation passed"))
