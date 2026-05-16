from __future__ import annotations

from unittest.mock import patch

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import SimpleTestCase

from core.management.commands.validate_production_env import validate_environment


SAFE_ENV = {
    "DJANGO_DEBUG": "0",
    "DJANGO_SECRET_KEY": "prod-secret-key-with-more-than-32-characters",
    "DJANGO_ALLOWED_HOSTS": "app.example.com,api",
    "DJANGO_CSRF_TRUSTED_ORIGINS": "https://app.example.com",
    "SESSION_COOKIE_SECURE": "1",
    "CSRF_COOKIE_SECURE": "1",
    "DJANGO_SECURE_PROXY_SSL_HEADER": "1",
    "CHANNEL_LAYER_BACKEND": "redis",
    "POSTGRES_PASSWORD": "not-the-dev-password-12345",
    "STATUS_ENDPOINT_PUBLIC": "proxy-restricted",
    "PUBLIC_RATE_LIMIT_POLICY": "proxy-and-app-limits",
}


class ProductionEnvValidationTests(SimpleTestCase):
    def test_strict_dev_defaults_fail_without_secret_leak(self):
        with patch.dict("os.environ", {}, clear=True):
            result = validate_environment(domain="app.example.com", strict=True)
        errors = "\n".join(result.errors)
        self.assertIn("DJANGO_DEBUG", errors)
        self.assertIn("DJANGO_SECRET_KEY", errors)
        self.assertIn("DJANGO_ALLOWED_HOSTS", errors)
        self.assertIn("SESSION_COOKIE_SECURE", errors)
        self.assertIn("CHANNEL_LAYER_BACKEND", errors)
        self.assertIn("POSTGRES_PASSWORD", errors)
        self.assertNotIn("local-dev-not-for-production", errors)
        self.assertNotIn("meeting_ai_dev", errors)

    def test_strict_safe_env_passes(self):
        with patch.dict("os.environ", SAFE_ENV, clear=True):
            result = validate_environment(domain="app.example.com", strict=True)
        self.assertEqual(result.errors, [])

    def test_domain_mismatch_fails(self):
        env = {**SAFE_ENV, "DJANGO_ALLOWED_HOSTS": "other.example.com"}
        with patch.dict("os.environ", env, clear=True):
            result = validate_environment(domain="app.example.com", strict=True)
        self.assertTrue(any("DJANGO_ALLOWED_HOSTS" in error for error in result.errors))

    def test_http_public_csrf_origin_fails(self):
        env = {**SAFE_ENV, "DJANGO_CSRF_TRUSTED_ORIGINS": "http://app.example.com"}
        with patch.dict("os.environ", env, clear=True):
            result = validate_environment(domain="app.example.com", strict=True)
        self.assertTrue(any("HTTPS" in error for error in result.errors))

    def test_command_raises_for_unsafe_env(self):
        with patch.dict("os.environ", {}, clear=True):
            with self.assertRaises(CommandError):
                call_command("validate_production_env", "--strict", "--domain", "app.example.com")
