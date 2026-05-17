from __future__ import annotations

import json
from unittest.mock import patch

from django.conf import settings
from django.core.cache import cache, caches
from django.test import Client, SimpleTestCase, override_settings
from rest_framework.settings import api_settings
from rest_framework.throttling import AnonRateThrottle, SimpleRateThrottle, UserRateThrottle

from core.views import AuthBurstRateThrottle


LOW_RATE_REST_FRAMEWORK = {
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "1/min",
        "user": "5/min",
        "auth": "1/min",
    },
}

LOCMEM_CACHE = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "rate-limit-abuse-controls-tests",
    }
}


class RateLimitAbuseControlTests(SimpleTestCase):
    def setUp(self):
        cache.clear()
        self.client = Client(HTTP_HOST="localhost")

    def tearDown(self):
        cache.clear()

    def reload_drf_settings(self):
        api_settings.reload()
        SimpleRateThrottle.cache = caches["default"]
        SimpleRateThrottle.cache.clear()
        rates = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
        AnonRateThrottle.THROTTLE_RATES = rates
        UserRateThrottle.THROTTLE_RATES = rates
        AuthBurstRateThrottle.THROTTLE_RATES = rates

    def test_drf_throttle_config_exists_and_uses_env_backed_rates(self):
        throttle_classes = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_CLASSES"]
        throttle_rates = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]

        self.assertIn("rest_framework.throttling.AnonRateThrottle", throttle_classes)
        self.assertIn("rest_framework.throttling.UserRateThrottle", throttle_classes)
        self.assertEqual(throttle_rates["anon"], settings.DRF_ANON_THROTTLE_RATE)
        self.assertEqual(throttle_rates["user"], settings.DRF_USER_THROTTLE_RATE)
        self.assertEqual(throttle_rates["auth"], settings.PUBLIC_AUTH_THROTTLE_RATE)

    @override_settings(REST_FRAMEWORK=LOW_RATE_REST_FRAMEWORK, CACHES=LOCMEM_CACHE)
    def test_anonymous_endpoint_returns_429_when_anon_rate_exceeded(self):
        self.reload_drf_settings()
        first = self.client.get("/api/auth/session/")
        second = self.client.get("/api/auth/session/")

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 429)

    @override_settings(
        REST_FRAMEWORK={
            **LOW_RATE_REST_FRAMEWORK,
            "DEFAULT_THROTTLE_RATES": {"anon": "100/min", "user": "100/min", "auth": "1/min"},
        },
        CACHES=LOCMEM_CACHE,
    )
    def test_login_returns_429_when_public_auth_rate_exceeded(self):
        self.reload_drf_settings()
        payload = json.dumps({"username": "missing", "password": "wrong"})

        with patch("core.serializers.authenticate", return_value=None):
            first = self.client.post("/api/auth/login/", data=payload, content_type="application/json")
            second = self.client.post("/api/auth/login/", data=payload, content_type="application/json")

        self.assertEqual(first.status_code, 400)
        self.assertEqual(second.status_code, 429)
