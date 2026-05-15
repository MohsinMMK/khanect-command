# Dependency Audit: CPU-Only VPS MVP

**Project:** Real-Time AI Meeting Assistant & Workflow Automation Platform  
**Source PRD:** `docs/product/PRD.md`  
**Date:** May 2026  
**Audit Version:** 0.1  
**Constraint:** CPU-only VPS, no GPU, free/local-first stack  
**Method:** Context7 documentation lookup + package index checks + PRD dependency review  

---

## 1. Executive Summary

PRD dependency stack is viable for a CPU-only VPS MVP, with one important constraint: realtime must mean **near-realtime**, not sub-second voice-agent latency.

Recommended baseline:

- Python runtime: **Python 3.12** for widest wheel compatibility.
- Backend framework: **Django 5.2 LTS** instead of Django 6.0 latest for MVP stability.
- WebSockets: **Django Channels 4.3.x + channels-redis 4.3.x**.
- Jobs: **Celery 5.6.x + Redis 7.4.x**.
- Agents: **Agno 2.6.x**, pinned tightly because APIs are moving fast.
- STT: **faster-whisper 1.2.x + CTranslate2 4.7.x**, `tiny.en` or `base.en`, INT8 CPU.
- LLM: **Ollama small models only** on CPU: `qwen3:1.7b`, `qwen2.5:3b`, `llama3.2:3b`.
- Embeddings: **FastEmbed 0.8.x + BGE-small**.
- RAG: **PostgreSQL 17 + pgvector extension 0.8.x + pgvector-python 0.4.x**.
- Search: **SearXNG self-hosted**.
- Frontend: **React 19.2.x + Vite 8.x + TypeScript 6.x**.
- UI: **shadcn 4.x + Tailwind 4.x**; **Base UI is still package-risky** because npm latest is RC.

---

## 2. Context7 Verification Summary

Context7 confirmed these PRD assumptions:

| Area | Context7 Result | Audit Decision |
|---|---|---|
| Agno | `/agno-agi/docs` supports `PostgresDb`, Teams, Workflows, memory, session storage | Keep Agno, pin exact minor |
| Django | `/django/django` docs confirm PostgreSQL + psycopg configuration and extension migrations | Keep Django; prefer 5.2 LTS |
| Django Channels | `/django/channels` confirms Redis channel layer, ASGI routing, `AsyncWebsocketConsumer` | Keep Channels + Redis |
| Celery | `/celery/celery` confirms Redis broker/backend, retries, Django task patterns | Keep Celery + Redis |
| pgvector | `/pgvector/pgvector` and `/pgvector/pgvector-python` available | Keep Postgres + pgvector |
| FastEmbed | `/qdrant/fastembed` available, local embedding library | Keep for CPU embeddings |
| SearXNG | `/searxng/searxng` available, free metasearch | Keep for free research backend |
| React | `/reactjs/react.dev` current docs available | Keep React 19 |
| Vite | `/vitejs/vite` current docs available | Keep Vite 8 if Node version supports it |
| shadcn/ui | `/shadcn-ui/ui` current docs available | Keep |
| Base UI | `/mui/base-ui` current docs available | Use cautiously; npm package is RC |
| Mermaid | `/mermaid-js/mermaid` current docs available | Keep |
| Recharts | `/recharts/recharts` current docs available | Keep |
| python-pptx | `/scanny/python-pptx` and docs available | Keep |
| Ollama | `/websites/ollama` available; local models + embeddings + OpenAI-compatible APIs | Keep for CPU-only local LLM |

---

## 3. Latest Package Index Snapshot

Package index check as of audit run:

### Python / PyPI

| Package | Latest Found | Recommended MVP Pin | Decision |
|---|---:|---:|---|
| Django | 6.0.5 | `Django~=5.2.14` | Use 5.2 LTS for stability |
| djangorestframework | 3.17.1 | `djangorestframework~=3.17.1` | Keep latest |
| channels | 4.3.2 | `channels~=4.3.2` | Keep latest |
| channels-redis | 4.3.0 | `channels-redis~=4.3.0` | Keep latest |
| celery | 5.6.3 | `celery~=5.6.3` | Keep latest |
| redis | 7.4.0 | `redis~=7.4.0` | Keep latest client |
| psycopg | 3.3.4 | `psycopg[binary,pool]~=3.3.4` | Keep; use pool support |
| pgvector | 0.4.2 | `pgvector~=0.4.2` | Python adapter only |
| agno | 2.6.7 | `agno==2.6.7` | Pin exact |
| faster-whisper | 1.2.1 | `faster-whisper~=1.2.1` | Keep |
| ctranslate2 | 4.7.1 | `ctranslate2~=4.7.1` | Keep |
| fastembed | 0.8.0 | `fastembed~=0.8.0` | Keep |
| python-pptx | 1.0.2 | `python-pptx~=1.0.2` | Keep |

### Node / npm

| Package | Latest Found | Recommended MVP Pin | Decision |
|---|---:|---:|---|
| react | 19.2.6 | `^19.2.6` | Keep |
| react-dom | 19.2.6 | `^19.2.6` | Keep |
| vite | 8.0.13 | `^8.0.13` | Keep if Node supports; else Vite 7 fallback |
| typescript | 6.0.3 | `^6.0.3` | Keep if ecosystem passes; else TS 5.9 fallback |
| @vitejs/plugin-react | 6.0.2 | `^6.0.2` | Keep |
| tailwindcss | 4.3.0 | `^4.3.0` | Keep |
| shadcn | 4.7.0 | dev/install CLI only | Do not treat as runtime dependency |
| @base-ui-components/react | 1.0.0-rc.0 | `1.0.0-rc.0` | Risk: RC package |
| mermaid | 11.15.0 | `^11.15.0` | Keep |
| recharts | 3.8.1 | `^3.8.1` | Keep |

---

## 4. Recommended Backend Dependency Set

Use Python 3.12 on VPS unless a dependency audit proves Python 3.13/3.14 wheels are complete.

```txt
Django~=5.2.14
djangorestframework~=3.17.1
channels~=4.3.2
channels-redis~=4.3.0
celery~=5.6.3
redis~=7.4.0
psycopg[binary,pool]~=3.3.4
pgvector~=0.4.2
agno==2.6.7
faster-whisper~=1.2.1
ctranslate2~=4.7.1
fastembed~=0.8.0
python-pptx~=1.0.2
python-dotenv~=1.2
structlog~=25.5
pydantic~=2.12
httpx~=0.28
beautifulsoup4~=4.14
lxml~=6.0
```

Notes:

- `agno` pinned exact because framework APIs are moving quickly.
- `Django 5.2 LTS` chosen over `Django 6.0.5` for production MVP stability.
- `psycopg[binary,pool]` supports Django PostgreSQL pooling options.
- `pgvector` package is Python adapter; database extension must be installed separately.
- Add `django-cors-headers`, `django-filter`, `drf-spectacular`, and auth package when implementation chooses auth/API docs style.

---

## 5. Recommended Frontend Dependency Set

```json
{
  "dependencies": {
    "@base-ui-components/react": "1.0.0-rc.0",
    "@vitejs/plugin-react": "^6.0.2",
    "clsx": "^2.1.1",
    "lucide-react": "latest",
    "mermaid": "^11.15.0",
    "react": "^19.2.6",
    "react-dom": "^19.2.6",
    "recharts": "^3.8.1",
    "tailwind-merge": "latest"
  },
  "devDependencies": {
    "shadcn": "^4.7.0",
    "tailwindcss": "^4.3.0",
    "typescript": "^6.0.3",
    "vite": "^8.0.13"
  }
}
```

Notes:

- `shadcn` is a CLI/code-distribution tool, not normal runtime component library.
- `Base UI` package is RC on npm. Risk acceptable for MVP if isolated behind local components.
- If Vite 8 or TypeScript 6 causes ecosystem breakage, fallback to Vite 7 + TypeScript 5.9.
- Add TanStack Query, React Router, Zod, and Zustand only when API/client state implementation starts.

---

## 6. Infrastructure Dependency Set

Recommended Docker services:

| Service | Recommended Image | Notes |
|---|---|---|
| PostgreSQL | `pgvector/pgvector:pg17` or equivalent Postgres 17 + pgvector | Use pgvector extension 0.8.x where available |
| Redis | `redis:7.4-alpine` | Shared for Channels and Celery |
| SearXNG | official/community SearXNG image | Prefer separate container; rate-limit external engines |
| API | Python 3.12 slim image | Django + ASGI server |
| Worker | Same API image | Celery worker |
| Web | Node current LTS image for build, nginx/caddy for static serve | Match Vite engine requirement |
| Ollama | `ollama/ollama` | CPU-only small models; expect slow generation |

PostgreSQL setup:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

Django migration can use:

```python
from django.contrib.postgres.operations import CreateExtension

operations = [CreateExtension("vector")]
```

---

## 7. CPU-Only AI Model Audit

### STT

Recommended:

```text
faster-whisper tiny.en int8  -> lowest CPU load, lower accuracy
faster-whisper base.en int8  -> better accuracy, higher latency
```

Do not use on CPU-only VPS for MVP:

```text
Whisper large-v3
NVIDIA Parakeet NIM
Llama 4 local
Mistral Small 24B local
Qwen3 14B local
```

### LLM

Recommended local model priority:

```text
1. qwen3:1.7b       -> fastest CPU option
2. qwen2.5:3b       -> balanced CPU option
3. llama3.2:3b      -> alternative small model
```

Use local LLM only for:

- Command classification
- Action item extraction
- Decision extraction
- Short summary updates
- Mermaid/chart draft generation

Run heavy tasks async or later swap to paid/GPU provider.

### Embeddings

Recommended:

```text
FastEmbed + BAAI/bge-small-en-v1.5
```

Reason: lightweight CPU embedding path for PostgreSQL + pgvector.

---

## 8. Compatibility Risks

| Risk | Severity | Mitigation |
|---|---|---|
| Django 6.0 latest may expose ecosystem incompatibilities | Medium | Use Django 5.2 LTS |
| Agno 2.6 APIs changing fast | High | Pin `agno==2.6.7`; wrap behind app services |
| Base UI npm package is RC | Medium | Isolate under local UI wrappers; avoid deep coupling |
| Vite 8 / TypeScript 6 ecosystem drift | Medium | Fallback to Vite 7 / TS 5.9 if install/build fails |
| CPU-only STT latency | High | 5–10 sec chunks; async transcription queue |
| CPU-only local LLM latency | High | Use small models; background jobs; strict max tokens |
| SearXNG engine rate limits | Medium | Cache results; configure engines; rate-limit agent use |
| Redis shared by Channels and Celery | Medium | Use separate Redis DB indexes or two Redis instances later |
| pgvector extension version drift | Medium | Pin Docker image and validate `SELECT vector_version()` |

---

## 9. PRD Changes Recommended

PRD `0.3` is mostly correct. Recommended additions:

1. Add dependency audit link to PRD.
2. Make Django 5.2 LTS explicit instead of generic Django.
3. Make Python 3.12 explicit for CPU-only VPS compatibility.
4. Mark Base UI as RC-risk and wrap components locally.
5. Define `faster-whisper` chunk target as 5–10 seconds.
6. Define local LLM tasks as bounded and async.
7. Require dependency lock files:
   - Backend: `uv.lock` or pinned `requirements.txt`
   - Frontend: `package-lock.json` / `pnpm-lock.yaml`

---

## 10. Final Audit Verdict

**Approved with constraints.**

The PRD dependency stack is technically valid as of May 2026 for a CPU-only VPS MVP if implementation stays honest about latency and model size.

Critical implementation rule:

```text
Manual transcript chunks first -> faster-whisper CPU chunks second -> paid/GPU realtime STT later.
```

Do not build product promises around sub-second audio AI on CPU-only VPS.
