"""Django settings for local MVP skeleton."""
from __future__ import annotations

import os
from pathlib import Path

from kombu import Queue

BASE_DIR = Path(__file__).resolve().parent.parent


def env_bool(name: str, default: bool = False) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def env_csv(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


def env_int(name: str, default: int = 0) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "local-dev-not-for-production")
DEBUG = env_bool("DJANGO_DEBUG", True)
ALLOWED_HOSTS = env_csv("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,api")
CSRF_TRUSTED_ORIGINS = env_csv("DJANGO_CSRF_TRUSTED_ORIGINS")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "channels",
    "core",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "core.middleware.RequestLoggingMiddleware",
    "core.middleware.IdempotencyMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
ASGI_APPLICATION = "config.asgi.application"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    }
]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("POSTGRES_DB", "meeting_ai"),
        "USER": os.getenv("POSTGRES_USER", "meeting_ai"),
        "PASSWORD": os.getenv("POSTGRES_PASSWORD", "meeting_ai_dev"),
        "HOST": os.getenv("POSTGRES_HOST", "db"),
        "PORT": os.getenv("POSTGRES_PORT", "5432"),
        "CONN_MAX_AGE": 60,
    }
}

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
if os.getenv("CHANNEL_LAYER_BACKEND", "memory") == "redis":
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels_redis.core.RedisChannelLayer",
            "CONFIG": {"hosts": [REDIS_URL]},
        }
    }
else:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels.layers.InMemoryChannelLayer",
        }
    }

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "json": {"()": "core.logging.JsonLogFormatter"},
        "plain": {"format": "%(asctime)s %(levelname)s %(name)s %(message)s"},
    },
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": os.getenv("LOG_FORMAT", "json")}},
    "root": {"handlers": ["console"], "level": os.getenv("LOG_LEVEL", "INFO")},
}

CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", REDIS_URL)
CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", REDIS_URL)
CELERY_QUEUE_DEFAULT = "default"
CELERY_QUEUE_STT = "stt"
CELERY_QUEUE_LLM = "llm"
CELERY_QUEUE_RESEARCH = "research"
CELERY_QUEUE_ARTIFACTS = "artifacts"
CELERY_QUEUE_OUTBOX = "outbox"
CELERY_QUEUE_MAINTENANCE = "maintenance"
CELERY_RELIABILITY_QUEUES = [
    CELERY_QUEUE_DEFAULT,
    CELERY_QUEUE_STT,
    CELERY_QUEUE_LLM,
    CELERY_QUEUE_RESEARCH,
    CELERY_QUEUE_ARTIFACTS,
    CELERY_QUEUE_OUTBOX,
    CELERY_QUEUE_MAINTENANCE,
]
CELERY_TASK_DEFAULT_QUEUE = CELERY_QUEUE_DEFAULT
CELERY_TASK_CREATE_MISSING_QUEUES = True
CELERY_TASK_QUEUES = tuple(Queue(queue) for queue in CELERY_RELIABILITY_QUEUES)
CELERY_TASK_ROUTES = {
    "core.dispatch_outbox_events": {"queue": CELERY_QUEUE_OUTBOX},
    "core.generate_artifact": {"queue": CELERY_QUEUE_ARTIFACTS},
    "core.generate_with_ollama": {"queue": CELERY_QUEUE_LLM},
    "core.process_meeting_command": {"queue": CELERY_QUEUE_LLM},
    "core.update_meeting_summary": {"queue": CELERY_QUEUE_LLM},
    "core.health_probe": {"queue": CELERY_QUEUE_MAINTENANCE},
    "core.run_searxng_search": {"queue": CELERY_QUEUE_RESEARCH},
    "core.run_agentic_workflow": {"queue": CELERY_QUEUE_LLM},
    "core.transcribe_audio_chunk": {"queue": CELERY_QUEUE_STT},
}
CELERY_TASK_TRACK_STARTED = True
CELERY_TASK_ACKS_LATE = True
CELERY_WORKER_PREFETCH_MULTIPLIER = 1

PROVIDER_FAILURE_THRESHOLD = max(1, int(os.getenv("PROVIDER_FAILURE_THRESHOLD", "3")))
PROVIDER_COOLDOWN_SECONDS = max(1, int(os.getenv("PROVIDER_COOLDOWN_SECONDS", "300")))
PROVIDER_TIMEOUT_SECONDS = max(1, int(os.getenv("PROVIDER_TIMEOUT_SECONDS", "30")))
PROVIDER_MAX_RETRIES = max(0, int(os.getenv("PROVIDER_MAX_RETRIES", "1")))
STT_PROVIDER_MAX_RETRIES = max(0, int(os.getenv("STT_PROVIDER_MAX_RETRIES", "0")))
STT_TASK_SOFT_TIME_LIMIT_SECONDS = max(1, int(os.getenv("STT_TASK_SOFT_TIME_LIMIT_SECONDS", "120")))
STT_TASK_TIME_LIMIT_SECONDS = max(STT_TASK_SOFT_TIME_LIMIT_SECONDS, int(os.getenv("STT_TASK_TIME_LIMIT_SECONDS", "150")))
AUDIO_CHUNK_MAX_BYTES = int(os.getenv("AUDIO_CHUNK_MAX_BYTES", str(20 * 1024 * 1024)))
MEDIA_RETENTION_DAYS = max(1, env_int("MEDIA_RETENTION_DAYS", 30))
MEDIA_RETENTION_DRY_RUN = env_bool("MEDIA_RETENTION_DRY_RUN", True)
MEDIA_RETENTION_BATCH_SIZE = max(1, env_int("MEDIA_RETENTION_BATCH_SIZE", 100))
MEDIA_RETENTION_INCLUDE_ACTIVE = env_bool("MEDIA_RETENTION_INCLUDE_ACTIVE", False)
OUTBOX_DISPATCH_LIMIT = max(1, env_int("OUTBOX_DISPATCH_LIMIT", 100))
OUTBOX_BACKLOG_DEGRADED_AFTER_SECONDS = max(1, env_int("OUTBOX_BACKLOG_DEGRADED_AFTER_SECONDS", 60))
OUTBOX_STATUS_LIMIT = max(1, env_int("OUTBOX_STATUS_LIMIT", 1000))
FASTER_WHISPER_MODEL = os.getenv("STT_MODEL", "tiny.en")
FASTER_WHISPER_DEVICE = os.getenv("FASTER_WHISPER_DEVICE", "cpu")
FASTER_WHISPER_COMPUTE_TYPE = os.getenv("FASTER_WHISPER_COMPUTE_TYPE", "int8")
FASTER_WHISPER_BEAM_SIZE = int(os.getenv("FASTER_WHISPER_BEAM_SIZE", "1"))
FASTER_WHISPER_LANGUAGE = os.getenv("FASTER_WHISPER_LANGUAGE", "en")
OPENAI_BYOK_ENABLED = env_bool("OPENAI_BYOK_ENABLED", True)
OPENAI_MODEL_CHOICES = [item.strip() for item in os.getenv("OPENAI_MODEL_CHOICES", "gpt-4o-mini,gpt-4o").split(",") if item.strip()]
OPENAI_DEFAULT_MODEL = os.getenv("OPENAI_DEFAULT_MODEL", OPENAI_MODEL_CHOICES[0] if OPENAI_MODEL_CHOICES else "gpt-4o-mini")
OPENAI_REQUEST_TIMEOUT_SECONDS = int(os.getenv("OPENAI_REQUEST_TIMEOUT_SECONDS", "45"))
OPENAI_STORE_RESPONSES = env_bool("OPENAI_STORE_RESPONSES", False)
PROVIDER_CREDENTIAL_ENCRYPTION_KEYS = os.getenv("PROVIDER_CREDENTIAL_ENCRYPTION_KEYS", "")
OLLAMA_ENABLED = env_bool("OLLAMA_ENABLED", True)
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://ollama:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen3:1.7b")
OLLAMA_NUM_PREDICT = int(os.getenv("OLLAMA_NUM_PREDICT", "384"))
SEARXNG_BASE_URL = os.getenv("SEARXNG_BASE_URL", "http://searxng:8080")
SEARXNG_MAX_RESULTS = int(os.getenv("SEARXNG_MAX_RESULTS", "5"))
SEARXNG_LANGUAGE = os.getenv("SEARXNG_LANGUAGE", "en")
EMBEDDINGS_ENABLED = env_bool("EMBEDDINGS_ENABLED", False)
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5")
SUMMARY_TRIGGER_SEGMENT_COUNT = max(1, int(os.getenv("SUMMARY_TRIGGER_SEGMENT_COUNT", "3")))
SUMMARY_MAX_SEGMENTS = max(1, int(os.getenv("SUMMARY_MAX_SEGMENTS", "30")))
SUMMARY_MAX_CONTEXT_CHUNKS = max(0, int(os.getenv("SUMMARY_MAX_CONTEXT_CHUNKS", "5")))
SUMMARY_PROMPT_CHAR_LIMIT = max(2000, int(os.getenv("SUMMARY_PROMPT_CHAR_LIMIT", "12000")))
COMMAND_TEXT_MAX_CHARS = max(100, int(os.getenv("COMMAND_TEXT_MAX_CHARS", "2000")))
AGENTIC_WORKFLOW_PROMPT_MAX_CHARS = max(100, int(os.getenv("AGENTIC_WORKFLOW_PROMPT_MAX_CHARS", "2000")))
AGNO_ENABLED = env_bool("AGNO_ENABLED", True)
COMMAND_TASK_SOFT_TIME_LIMIT_SECONDS = max(1, int(os.getenv("COMMAND_TASK_SOFT_TIME_LIMIT_SECONDS", "30")))
COMMAND_TASK_TIME_LIMIT_SECONDS = max(COMMAND_TASK_SOFT_TIME_LIMIT_SECONDS, int(os.getenv("COMMAND_TASK_TIME_LIMIT_SECONDS", "45")))
CELERY_TASK_ANNOTATIONS = {
    "core.process_meeting_command": {
        "soft_time_limit": COMMAND_TASK_SOFT_TIME_LIMIT_SECONDS,
        "time_limit": COMMAND_TASK_TIME_LIMIT_SECONDS,
    },
    "core.transcribe_audio_chunk": {
        "soft_time_limit": STT_TASK_SOFT_TIME_LIMIT_SECONDS,
        "time_limit": STT_TASK_TIME_LIMIT_SECONDS,
    },
}

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_ROOT = Path(os.getenv("DJANGO_MEDIA_ROOT", BASE_DIR / "media"))
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

DRF_ANON_THROTTLE_RATE = os.getenv("DRF_ANON_THROTTLE_RATE", "120/min")
DRF_USER_THROTTLE_RATE = os.getenv("DRF_USER_THROTTLE_RATE", "600/min")
PUBLIC_AUTH_THROTTLE_RATE = os.getenv("PUBLIC_AUTH_THROTTLE_RATE", "10/min")

REST_FRAMEWORK = {
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": DRF_ANON_THROTTLE_RATE,
        "user": DRF_USER_THROTTLE_RATE,
        "auth": PUBLIC_AUTH_THROTTLE_RATE,
    },
}

SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = env_bool("SESSION_COOKIE_SECURE", False)
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SECURE = env_bool("CSRF_COOKIE_SECURE", False)
SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", False)
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https") if env_bool("DJANGO_SECURE_PROXY_SSL_HEADER", False) else None
SECURE_HSTS_SECONDS = max(0, env_int("SECURE_HSTS_SECONDS", 0))
SECURE_HSTS_INCLUDE_SUBDOMAINS = env_bool("SECURE_HSTS_INCLUDE_SUBDOMAINS", False)
SECURE_HSTS_PRELOAD = env_bool("SECURE_HSTS_PRELOAD", False)
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
REFERRER_POLICY = "same-origin"
