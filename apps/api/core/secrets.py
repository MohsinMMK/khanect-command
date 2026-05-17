"""Secret encryption helpers for provider credentials."""
from __future__ import annotations

import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings


def _key_material() -> list[bytes]:
    configured = [item.strip() for item in settings.PROVIDER_CREDENTIAL_ENCRYPTION_KEYS.split(",") if item.strip()]
    if configured:
        return [item.encode("utf-8") for item in configured]
    digest = hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()
    return [base64.urlsafe_b64encode(digest)]


def active_key_id() -> str:
    return "v1"


def encrypt_secret(value: str) -> str:
    if not value:
        return ""
    return Fernet(_key_material()[0]).encrypt(value.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str) -> str:
    if not ciphertext:
        return ""
    last_error: Exception | None = None
    for key in _key_material():
        try:
            return Fernet(key).decrypt(ciphertext.encode("utf-8")).decode("utf-8")
        except InvalidToken as exc:
            last_error = exc
    raise ValueError("provider credential could not be decrypted") from last_error


def secret_fingerprint(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:16]


def secret_last4(value: str) -> str:
    return value[-4:] if len(value) >= 4 else ""
