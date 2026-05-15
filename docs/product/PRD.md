# PRD: Real-Time AI Meeting Assistant & Workflow Automation Platform

**Status:** Final MVP PRD baseline  
**Version:** 0.6  
**Date:** May 2026  
**Owner:** Product / Engineering  
**Deployment Constraint:** Hostinger VPS: 2 vCPU, 7.9GB RAM, 96GB disk, no GPU  
**Verification:** Web-verified against May 2026 official/public docs  
**Dependency Audit:** `docs/architecture/dependency-audit-may-2026.md`  
**Reliability Plan:** `docs/architecture/reliability-hardening-plan.md`  

---

## 1. Product Summary

Build a production-grade MVP for a real-time AI meeting assistant that can ingest live meeting audio, maintain long-running meeting context, run parallel AI research and artifact-generation agents, and produce structured outputs such as summaries, decisions, action items, diagrams, charts, and PowerPoint decks.

The product should feel like a serious enterprise SaaS platform, not a demo. It should support live meetings, pre-meeting context ingestion, AI-assisted research, workflow automation, and durable organizational memory.

---

## 2. May 2026 Architecture Baseline

Recommended MVP defaults as of May 2026:

| Area | MVP Choice | Reason |
|---|---|---|
| Backend | Python 3.12 + Django 5.2 LTS + Django REST Framework | Mature, stable Python SaaS backend foundation with broad dependency compatibility |
| Realtime backend | Django Channels + Redis channel layer | Native WebSocket support for Django ecosystem |
| Async jobs | Celery + Redis | Reliable long-running job execution and retries |
| Database | PostgreSQL | Strong relational core for SaaS data |
| Vector retrieval | PostgreSQL + pgvector | Keeps RAG inside primary database stack |
| Agent framework | Agno Teams + Agno Workflows | Parallel agents plus deterministic auditable pipelines |
| STT provider | faster-whisper `tiny.en` / `base.en` with INT8 CPU inference | Best free CPU-only VPS path; supports near-realtime chunked transcription |
| Alternative STT | NVIDIA Parakeet / NIM, Deepgram, OpenAI Realtime | Future options if GPU or paid API budget becomes available |
| LLM runtime | Ollama with small CPU-friendly models | Free local inference on VPS; slower but avoids API cost |
| MVP LLM models | `qwen3:1.7b`, `qwen2.5:3b`, or `llama3.2:3b` | Practical CPU-only command detection, extraction, and summaries |
| Embeddings | FastEmbed + `bge-small-en-v1.5` | Lightweight local embeddings for pgvector RAG |
| Web research | Self-hosted SearXNG | Free search backend for research agents |
| Frontend | React + Vite + TypeScript | Fast modern web app stack |
| UI | Shadcn UI + Base UI wrappers | Enterprise-grade composable design system; Base UI package isolated due RC risk |
| Artifacts | Mermaid, Recharts JSON, python-pptx | Covers diagrams, charts, and downloadable decks |
| Reliability core | Outbox events + idempotency keys + Celery dead-letter states | Prevents data loss, duplicate work, and silent failures |

### VPS Resource Constraint

MVP is designed for current Hostinger VPS capacity:

| Resource | Current State | MVP Rule |
|---|---:|---|
| CPU | 2 vCPU, low current load | Run one CPU-heavy AI task at a time |
| RAM | 7.9GB total, ~6.0GB available | Reserve 1.5GB; new app stack max ~4.5GB |
| Swap | 4GB total, ~375MB used | Emergency buffer only |
| Disk | 96GB total, 35GB used, 62GB free | Keep disk under 70GB used |
| GPU | None | No GPU-only model in MVP |

Therefore:

- Use **near-realtime audio chunking**, not ultra-low-latency voice-agent streaming.
- Transcribe 5–10 second audio chunks with `faster-whisper` using INT8 CPU mode.
- Keep local LLM tasks small: command detection, extraction, summarization, artifact drafting.
- Run research, slide generation, and long summaries asynchronously through Celery.
- Avoid large local models such as Llama 4, Mistral Small 24B, Whisper large-v3, and NVIDIA Parakeet NIM unless GPU is added later.
- Keep provider interfaces modular so paid APIs or GPU-backed models can replace local CPU services later.
- Set Docker memory limits so Postgres, Redis, API, worker, STT/LLM, and web services cannot exhaust VPS RAM.

---

## 3. Problem Statement

Meetings generate valuable decisions, context, questions, action items, research needs, and artifacts, but most of this information is lost or manually reconstructed afterward.

Existing meeting tools mostly produce passive transcripts or summaries. Users need an active AI assistant that can listen, understand, research, create artifacts, and preserve memory while the meeting is happening.

---

## 4. Target Users

### Primary Users

- Product teams
- Startup founders
- Strategy teams
- Engineering leads
- Consultants
- Sales / customer success teams
- Research-heavy business teams

### Primary Buyer

- SaaS teams and enterprise teams that run complex meetings and need traceable decisions, live research, and post-meeting execution assets.

---

## 5. Product Goals

### MVP Goals

1. Create meeting sessions.
2. Upload pre-meeting context documents.
3. Index context into searchable knowledge chunks.
4. Stream live transcript segments into backend.
5. Detect commands, decisions, action items, and research requests.
6. Dispatch tasks to Agno agents and workflows.
7. Run internet research and artifact generation in background jobs.
8. Push transcript, agent activity, and artifacts to frontend in real time.
9. Generate downloadable PowerPoint decks.
10. Preserve meeting summaries, decisions, action items, and durable memory.

### Non-Goals For MVP

- Perfect speaker diarization.
- Native Zoom / Google Meet bot integration.
- Full enterprise SSO.
- Advanced admin analytics.
- Fully autonomous multi-hour agent planning without human confirmation.
- Multi-language ASR beyond provider capability.

---

## 6. MVP Success Criteria

MVP is successful when user can complete this vertical slice:

1. Create workspace and meeting session.
2. Upload Markdown agenda.
3. Backend parses, chunks, embeds, and stores agenda.
4. User starts live meeting view.
5. Browser sends text chunks or 5–10 second audio chunks.
6. Backend transcribes audio chunks when needed and stores timestamped transcript segments.
7. Frontend updates transcript over WebSocket.
8. User says or types: “Create a Mermaid architecture diagram from this discussion.”
9. Orchestrator detects command and starts workflow.
10. Diagram Agent generates valid Mermaid syntax.
11. Generated artifact is saved in database.
12. Frontend artifact panel updates live.
13. User requests “Generate 3 slides from decisions so far.”
14. Slide workflow creates downloadable `.pptx` file.
15. End meeting summary includes decisions, action items, open questions, and generated artifacts.

---

## 7. Core User Stories

### Meeting Setup

- As a user, I can create a meeting session so that all transcript, research, and artifacts are grouped.
- As a user, I can upload a Markdown agenda so that the AI knows meeting context before discussion starts.
- As a user, I can view a pre-meeting brief generated from uploaded context.

### Live Meeting

- As a user, I can see transcript segments update live.
- As a user, I can see current AI activity while agents work.
- As a user, I can type manual commands during a meeting.
- As a speaker, I can issue voice commands that trigger workflows.

### AI Intelligence

- As a user, I can ask for live research and receive source-aware findings.
- As a user, I can ask for a summary of decisions so far.
- As a user, I can ask the assistant to capture an action item.
- As a user, I can ask the assistant to generate diagrams, charts, or slides.

### Post-Meeting

- As a user, I can download meeting summary and slide deck artifacts.
- As a user, I can review extracted decisions and action items.
- As a user, I can reuse durable project memory in future meetings.

---

## 8. Functional Requirements

## 8.1 Workspaces and Users

- Support user accounts.
- Support workspace / organization ownership.
- Support workspace-scoped meeting sessions.
- Support role-ready data model even if MVP uses simple permissions.

## 8.2 Meeting Sessions

Each meeting session must include:

- Title
- Workspace
- Owner
- Status: `scheduled`, `live`, `ended`, `archived`
- Start and end timestamps
- Running summary
- Linked transcript segments
- Linked uploaded context documents
- Linked artifacts, decisions, action items, research tasks

## 8.3 Pre-Meeting Context Ingestion

Users can upload:

- Markdown files
- Plain text files
- Meeting agenda notes

System must:

1. Store original document securely.
2. Parse text.
3. Chunk content.
4. Generate embeddings.
5. Store knowledge chunks in PostgreSQL + pgvector.
6. Generate pre-meeting brief.
7. Make chunks retrievable by live orchestrator.

## 8.4 Live Transcription

MVP must support:

- Incremental transcript chunk ingestion.
- Timestamps per segment.
- Speaker field in data model.
- Provider abstraction.
- Realtime frontend updates.

Recommended MVP provider:

- `faster-whisper` using `tiny.en` or `base.en` models with INT8 CPU inference.
- Audio should be processed as 5–10 second chunks for near-realtime transcription on CPU-only VPS infrastructure.

Provider abstraction must allow later replacement with:

- NVIDIA Parakeet streaming ASR when GPU infrastructure is available
- Deepgram, OpenAI Realtime, or other paid realtime STT providers if budget allows
- Other custom ASR providers

## 8.5 Transcript Processing Workflow

For each transcript segment, system should:

1. Store segment.
2. Broadcast segment to frontend.
3. Classify segment intent:
   - Context update
   - Command
   - Research request
   - Artifact request
   - Decision
   - Action item
   - Open question
4. Retrieve relevant context from knowledge layer.
5. Update running summary if needed.
6. Dispatch agent task if needed.
7. Store workflow run and outputs.
8. Broadcast activity updates.

## 8.6 Agent Orchestration

Use Agno Teams for flexible parallel agent execution.

Initial agents:

- Main Orchestrator Agent
- Research Agent
- Diagram Agent
- Chart Agent
- Slide Agent
- Meeting Summary Agent
- Decision Extraction Agent
- Action Item Agent

Use Agno Workflows for deterministic pipelines:

- Transcript processing workflow
- Research workflow
- Diagram generation workflow
- Chart generation workflow
- Slide deck generation workflow
- End-of-meeting summary workflow

## 8.7 Real-Time Research

Research tasks must include:

- Query
- Trigger source: `voice_command`, `typed_command`, `agent_inference`, `manual`
- Status: `queued`, `processing`, `ready`, `failed`
- Source URLs
- Summary
- Findings
- Timestamp
- Linked meeting session

Research output must be:

- Structured
- Source-aware
- Linked to transcript context
- Available for summaries and slide generation

## 8.8 Artifact Generation

Supported MVP artifact types:

1. Mermaid diagrams
2. Recharts-ready JSON
3. PowerPoint `.pptx` decks

Each artifact must include:

- ID
- Meeting session ID
- Type
- Title
- Status
- Created timestamp
- Updated timestamp
- Content JSON or file URL
- Error message if failed

Artifact statuses:

- `queued`
- `processing`
- `ready`
- `failed`

## 8.9 Meeting Intelligence

System must extract and maintain:

- Running summary
- Decisions
- Action items
- Open questions
- Key topics
- Research findings
- Relevant uploaded context

## 8.10 Durable Memory

Use Agno Memory or compatible memory module for:

- User-level preferences
- Workspace-level preferences
- Project decisions
- Reusable facts across meetings

Examples:

- “Team prefers React over Angular.”
- “Product targets hospitals.”
- “Backend standard is Django.”

Memory writes should be explicit or confidence-gated. MVP should avoid silently storing sensitive facts without clear rules.

---

## 9. Non-Functional Requirements

## 9.1 Performance

- Transcript broadcast latency target: < 1 second after segment receipt.
- Command detection target: < 3 seconds after segment receipt.
- Research task first update target: < 10 seconds.
- Artifact generation can run async.

## 9.2 Reliability

Reliability rule: **data first, events second, AI third, UI always honest**.

- Use append-only storage for transcript, commands, workflow events, agent events, and artifact status transitions.
- Store raw audio chunks before STT so failed transcription can retry.
- Require idempotency keys for commands, uploads, transcript chunks, audio chunks, and artifact requests.
- Use transactional outbox pattern for WebSocket events: database commit first, broadcast second.
- Background jobs must support retries, exponential backoff, and dead-letter states.
- Failed workflows must store error state, attempt count, and retry eligibility.
- WebSocket reconnect must resync latest meeting state from REST snapshot and replay missed events when possible.
- Artifact jobs must be idempotent and use two-phase status updates: `queued` -> `processing` -> `ready` or `failed`.
- Local STT/LLM/Search providers must have timeouts, circuit breakers, and degraded-provider states.
- CPU-heavy queues must enforce concurrency limits and backpressure.

## 9.3 Security

- Uploaded files must be size-limited and type-validated.
- File access must be workspace-scoped.
- API endpoints must enforce authentication.
- Secrets must live in environment variables.
- Tool calls and research URLs must be logged.
- User content must not be exposed across workspaces.
- Commands, uploads, STT chunks, and research requests must be rate-limited.
- Raw file paths must never be exposed to frontend.
- Logs must redact secrets, uploaded document content, and credential-like values.

## 9.4 Observability

- Structured logs for workflows, agents, tool calls, and background jobs.
- Store AgentRun, WorkflowRun, and ToolCall records.
- Track token usage and provider cost when available.
- Track artifact generation errors.
- Track queue depth, worker heartbeat, provider health, dead-letter count, and WebSocket reconnects.
- Include request ID, workspace ID, meeting ID, job ID, workflow run ID, and provider name in logs.

## 9.5 Cost Control

- Use summarization checkpoints for long meetings.
- Retrieve only relevant knowledge chunks.
- Use cheaper models for classification and extraction.
- Use stronger models for synthesis, artifacts, and complex research.
- Add per-workspace usage accounting later.

---

## 10. Data Model Requirements

Initial Django models:

- User
- Workspace
- WorkspaceMembership
- MeetingSession
- TranscriptSegment
- UploadedContextDocument
- KnowledgeChunk
- AgentRun
- WorkflowRun
- ToolCall
- ResearchTask
- ResearchResult
- GeneratedArtifact
- ActionItem
- MeetingDecision
- MeetingSummary
- DurableMemory
- OutboxEvent
- IdempotencyKey
- JobRun
- ProviderHealth
- SystemEvent
- ErrorReport
- AudioChunk

Optional later models:

- IntegrationCredential
- BillingAccount
- UsageEvent
- SpeakerProfile
- MeetingTopic

---

## 11. API Requirements

## 11.1 REST API

Initial endpoints:

- `POST /api/workspaces/`
- `GET /api/workspaces/`
- `POST /api/meetings/`
- `GET /api/meetings/{id}/`
- `POST /api/meetings/{id}/start/`
- `POST /api/meetings/{id}/end/`
- `POST /api/meetings/{id}/transcript-segments/`
- `POST /api/meetings/{id}/commands/`
- `POST /api/meetings/{id}/context-documents/`
- `GET /api/meetings/{id}/artifacts/`
- `GET /api/meetings/{id}/summary/`
- `GET /api/artifacts/{id}/download/`

## 11.2 WebSocket Events

Channel:

- `/ws/meetings/{meeting_session_id}/`

Server events:

- `transcript.segment.created`
- `agent.run.started`
- `agent.run.updated`
- `agent.run.completed`
- `workflow.run.started`
- `workflow.run.completed`
- `research.task.updated`
- `artifact.created`
- `artifact.updated`
- `meeting.summary.updated`
- `decision.created`
- `action_item.created`
- `error.created`

Client events:

- `command.submitted`
- `meeting.ping`

---

## 12. Frontend Requirements

## 12.1 Live Meeting View

Must include:

- Live transcript panel
- Current speaker / timestamp display
- AI topic detection area
- Agent activity feed
- Recent research findings

## 12.2 Artifact Panel

Must show:

- Mermaid previews
- Chart previews from Recharts JSON
- PowerPoint deck status and download button
- Failed artifact errors

## 12.3 Meeting Intelligence Panel

Must show:

- Running summary
- Decisions
- Action items
- Open questions
- Retrieved context snippets

## 12.4 Command Input

User can type commands:

- “Summarize decisions so far.”
- “Research latest pricing of X.”
- “Create Mermaid diagram from last 10 minutes.”
- “Prepare 3-slide deck.”
- “Capture this as action item.”

---

## 13. UX Direction

Visual target:

- Modern enterprise SaaS
- Dark neutral base
- Cyan / teal accent
- High information density
- Clear hierarchy
- Minimal clutter
- Elegant cards and panels

Reference quality:

- Linear
- Vercel Dashboard
- Deel
- Modern AI productivity tools

Core layout:

- Left: meeting/session navigation
- Center: live transcript and command input
- Right: meeting intelligence and artifacts
- Bottom or side rail: agent activity stream

---

## 14. Monorepo Structure

```text
/apps
  /api
    /config
    /apps
      /accounts
      /workspaces
      /meetings
      /transcripts
      /context_docs
      /knowledge
      /agents
      /workflows
      /research
      /artifacts
      /realtime
    /services
      /stt
      /llm
      /memory
      /storage
    /tests

  /web
    /src
      /app
      /components
      /features
        /meetings
        /transcript
        /artifacts
        /intelligence
        /commands
      /lib
      /types
      /styles

/packages
  /shared
    /schemas
    /constants
    /contracts

/infra
  /docker
  /deployment
  /scripts

/docs
  /architecture
  /api
  /product
```

---

## 15. Technical Architecture

## 15.1 Backend Apps

- `accounts`: users and auth
- `workspaces`: orgs and memberships
- `meetings`: sessions and lifecycle
- `transcripts`: transcript segment storage
- `context_docs`: upload and parsing
- `knowledge`: embeddings and pgvector retrieval
- `agents`: Agno agents and teams
- `workflows`: Agno workflows and orchestration pipelines
- `research`: research tasks and results
- `artifacts`: Mermaid, charts, PPTX generation
- `realtime`: WebSocket consumers and event broadcasting

## 15.2 Provider Abstractions

STT interface:

- `create_session()`
- `stream_audio()`
- `handle_transcript_event()`
- `close_session()`

LLM interface:

- `chat()`
- `structured_output()`
- `tool_call()`
- `summarize_long_context()`
- `embed()`

Artifact interface:

- `generate_mermaid()`
- `generate_chart_json()`
- `generate_pptx()`

---

## 16. Initial Implementation Phases

## Phase 1: Foundation

- Create monorepo.
- Set up Django API.
- Set up React frontend.
- Add Docker Compose with PostgreSQL, Redis, API, worker, web.
- Add base auth and workspace models.

## Phase 2: Meeting + Transcript Realtime

- Add MeetingSession and TranscriptSegment models.
- Add REST endpoints.
- Add Django Channels WebSocket.
- Add frontend live meeting page.
- Support manual transcript chunk submission first.

## Phase 3: Context Upload + RAG

- Add file upload.
- Parse Markdown/text.
- Chunk documents.
- Store embeddings in pgvector.
- Retrieve relevant chunks during command handling.

## Phase 4: Agno Orchestration

- Add Main Orchestrator Agent.
- Add Research Agent.
- Add Diagram Agent.
- Add transcript-processing workflow.
- Store AgentRun and WorkflowRun.

## Phase 5: Artifacts

- Generate Mermaid artifacts.
- Generate Recharts JSON artifacts.
- Generate PPTX decks with python-pptx.
- Show artifact statuses live.

## Phase 6: Production Hardening

- Add transactional outbox event dispatcher.
- Add idempotency key enforcement.
- Add Celery queue separation: `stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`.
- Add retry, backoff, and dead-letter handling.
- Add provider health checks and circuit breakers.
- Add WebSocket reconnect/resync flow.
- Add structured logs and core metrics.
- Add tool-call tracking.
- Add cost/usage tracking where available.
- Add security review.
- Add backup/restore test.
- Add UX degraded-state polish.

---

## 17. Key Risks

| Risk | Mitigation |
|---|---|
| MVP scope too broad | Build vertical slice first |
| CPU-only STT latency | Start with manual transcript API, then 5–10 second faster-whisper audio chunks |
| Agent outputs unreliable | Use workflows for deterministic steps and structured outputs |
| Long meeting context overflow | Use rolling summaries, durable memory, and RAG retrieval |
| Vendor lock-in | Provider abstraction for STT and LLM |
| Research hallucinations | Require source-aware research output |
| Artifact failures | Async jobs, status tracking, retries, error storage |
| WebSocket event loss | Transactional outbox + reconnect snapshot + event replay |
| Duplicate commands/uploads | Idempotency keys and input hashes |
| CPU queue overload | Separate queues, strict concurrency, visible queued states |
| Provider outage | Timeouts, circuit breakers, degraded provider state |

---

## 18. Acceptance Criteria

MVP must pass these checks:

- User can create meeting session.
- User can upload Markdown agenda.
- Agenda becomes searchable knowledge chunks.
- User can stream or submit transcript segments.
- Frontend receives transcript updates live.
- Backend detects typed command.
- Research Agent can run and save result.
- Diagram Agent can create valid Mermaid artifact.
- Slide workflow can create downloadable `.pptx`.
- Meeting summary includes decisions and action items.
- All agent/workflow runs are stored with status and errors.
- Failed artifact job surfaces failure in frontend.
- Duplicate command submission with same idempotency key does not create duplicate jobs.
- WebSocket disconnect/reconnect restores latest transcript, artifacts, activity, and summary.
- Raw audio chunk can be retried if STT fails.
- Dead-lettered job is visible to operator and linked to original meeting/session.
- Meeting can end cleanly even if AI workers are down.
- End summary can regenerate from stored transcript and summary checkpoints.
- Backup/restore path is tested on staging data.

---

## 19. Open Product Questions

1. Should MVP require real microphone streaming, or start with transcript text streaming first?
2. Should auth be session-cookie based or JWT-based?
3. Should uploaded files store locally for MVP or use S3-compatible object storage immediately?
4. Should memory writes require user approval?
5. Which small local LLM should be configured by default: `qwen3:1.7b`, `qwen2.5:3b`, or `llama3.2:3b`?
6. Should SearXNG be self-hosted on the same VPS or a separate lightweight VPS?

---

## 20. Recommended MVP Constraint

Build first working vertical slice before expanding breadth:

1. Meeting session
2. Markdown agenda upload
3. pgvector indexing
4. Transcript chunk ingestion
5. Command detection
6. Agno workflow dispatch
7. One research or diagram agent
8. Saved artifact
9. Live frontend update
10. End-meeting summary

Do not build advanced integrations until this path works end-to-end.

---

## 21. May 2026 Web Verification Notes

This PRD was checked against current May 2026 public/official documentation and remains technically sound.

Verified architecture decisions:

- **Dependency audit completed:** see `docs/architecture/dependency-audit-may-2026.md`.
- **Agno** supports Postgres-backed storage for agents, teams, and workflows through `PostgresDb`.
- **Agno Teams** and memory patterns support multi-agent collaboration and persistent memory.
- **faster-whisper** remains a practical free CPU-capable STT default through CTranslate2 and INT8 inference.
- **NVIDIA Parakeet / NIM** remains valid as future streaming/self-hosted ASR option when GPU infrastructure exists.
- **Ollama small models** such as Qwen 1.7B/3B-class and Llama 3B-class remain practical for CPU-only lightweight agent tasks.
- **SearXNG** remains valid as a free self-hosted metasearch backend for research agents.
- **Django Channels + channels-redis** remains valid realtime WebSocket/channel-layer stack.
- **Celery + Redis** remains appropriate for Django background tasks and retries.
- **PostgreSQL + pgvector** remains appropriate for storing embeddings beside relational meeting data.
- **FastEmbed / BGE-small** remains appropriate for lightweight local embeddings.
- **python-pptx**, **Mermaid**, and **Recharts JSON** remain practical artifact targets for MVP.

Implementation caution from verification:

- Start with **manual transcript chunk submission** plus backend workflows before microphone audio ingestion.
- On CPU-only VPS, use 5–10 second `faster-whisper` chunks; do not promise sub-second realtime STT.
- Keep STT interface provider-agnostic so OpenAI Realtime, Deepgram, or GPU Parakeet can be added later.
- Use provider adapters for LLMs because tool-call formats vary across model vendors and runtimes.
- Keep local LLM tasks bounded; run heavy synthesis asynchronously or swap to paid/GPU provider later.
- Pin pgvector and dependency versions in Docker/build files and monitor pgvector security releases.

Primary verification sources:

- Agno PostgreSQL database docs
- Agno Postgres for Workflows docs
- Agno Postgres for Teams docs
- Agno Memory docs
- faster-whisper / CTranslate2 public benchmarks and setup guides
- NVIDIA Parakeet / NIM docs
- Ollama Qwen/Llama local model docs and tool-use reports
- SearXNG docs
- Django Channels docs
- channels-redis package docs
- pgvector and pgvector-python docs
- PostgreSQL pgvector release notes
