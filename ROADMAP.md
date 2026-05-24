# Khanect Command — Feature & Refinement Roadmap (May 2026)

Synthesized from 3 parallel research subagents against the codebase, PRD, competitor landscape, and solo-SaaS constraints.

---

## What We Know

### Khanect's Unique Wedge (no competitor has all three)
1. **Agentic artifact generation during meetings** — Mermaid/chart/PPTX from voice commands. Only tool that does this.
2. **Privacy-first self-hosted local AI** — CPU-only VPS. No data leaves your infra. 46-50% of workers cite privacy as barrier — this IS the answer.
3. **Canvas/visual scenes** — Excalidraw canvas with AI scene generation. Miro Canvas 26 validates this direction.

### Competitor Landscape (May 2026)
- **Table stakes**: transcription + summary + action items. Every tool ships these.
- **New requirement**: bot-free mode (Granola $1.5B valuation, Fathom added Apr 2026). Visible bots = social liability.
- **Sticky feature**: cross-meeting search (Fireflies "AskFred" — $1B valuation moment).
- **Biggest complaints**: accuracy lies (claimed 95%+, real 62-92%), hidden pricing (credits, minute caps), privacy fears, speaker attribution fails.
- **Legal risk**: Otter and Fireflies under class action lawsuits (BIPA). Local processing = defensible.

### What Khanect Already Has (strong foundation)
- ✅ All PRD Phase 1-5 features built
- ✅ 26 backend test files, 17 frontend test files
- ✅ Outbox, idempotency, circuit breakers, JobRun state machine
- ✅ 7 Celery queues, provider health tracking, structured logging
- ✅ Excalidraw canvas with AI scene generation, smart layout, templates
- ✅ WebSocket realtime with reconnect + resync
- ✅ SearXNG research agent (real-time web search)
- ✅ 5 agentic workflow types (war room, simulation, stakeholder panel, memory mint, artifact pack)
- ✅ Docker Compose prod + local, CI/CD (pytest, ruff, vitest, Playwright smoke)
- ✅ Production beta live at command.khanect.com (Caddy + TLS)

### What's Missing (prioritized)
- ❌ Cross-meeting semantic search (pgvector exists, just not queried across meetings)
- ❌ Action item status tracking (model exists, missing state machine + UI)
- ❌ Share/export meeting summaries (no public share link)
- ❌ Audio file upload + synced transcript playback
- ❌ Object storage (local disk only — fragile)
- ❌ Automated backup verification
- ❌ Monitoring dashboard (SSH-only ops visibility)
- ❌ Email notifications
- ❌ Google Calendar integration
- ❌ Speaker diarization (placeholder only)
- ❌ Monolithic `core` Django app (PRD planned 11 separate apps)
- ❌ 1299-line `main.tsx` (no router, no page components)
- ❌ Mermaid/Recharts inline rendering in frontend (backend generates, frontend just shows status badge)
- ❌ Missing models: SystemEvent, UsageEvent, ErrorReport, DurableMemory (active store)
- ❌ `/api/meetings/{id}/snapshot/` endpoint (WebSocket references it but doesn't exist)

### Local AI State (May 2026)
- **faster-whisper**: v1.0.3 CPU + tiny.en INT8 = near-realtime STT. Pin v1.0.3 (v1.1.0 slower on CPU).
- **Qwen3-1.7B**: Apache 2.0, thinking mode, strongest <2B model. Drop-in upgrade from qwen2.5:3b. ~1.5GB Q4_K_M.
- **Qwen3-4B**: Sweet spot for meeting summarization on CPU. ~3GB Q4_K_M. Use for deeper analysis.
- **FastEmbed + bge-small-en-v1.5**: Still best CPU embedding option.

---

## Recommended Next Moves (ordered)

### Phase A: Trust & Reliability (Week 1-2)

| # | Feature | Effort | Why | Prereqs |
|---|---------|--------|-----|---------|
| 1 | **Object Storage (MinIO or B2)** | S (1-3d) | Unblocks audio upload, artifact downloads, PDF export, backup offsite. Local disk = fragile. | None |
| 2 | **Automated Backup + Restore Test** | S (1-3d) | PRD Phase 6 REQUIRES this before users. Data loss = instant churn for a memory tool. | #1 |
| 3 | **Monitoring Dashboard** | S-M (3-5d) | Prevent silent failures. Queue depth, dead-letter, provider health, disk usage. Currently SSH-only. | None |

**After Phase A**: system is trustworthy. You can onboard users without fear.

### Phase B: Sticky Features (Week 3-4)

| # | Feature | Effort | Why | Prereqs |
|---|---------|--------|-----|---------|
| 4 | **Cross-Meeting Semantic Search** | M (1-2wk) | THE sticky feature. "What did we decide about pricing in Q1?" across all meetings. Users build data they can't leave. pgvector + embeddings already exist — just need cross-meeting query endpoint + chat UI. | None |
| 5 | **Action Item Status Tracking** | S (1-3d) | Tiny effort, massive perceived value. Transforms from "extract and forget" to workflow tool. Add status/due_date/assignee + workspace dashboard. | None |

**After Phase B**: product is sticky. Users have reason to return daily, not just during meetings.

### Phase C: Growth & Engagement (Week 5-6)

| # | Feature | Effort | Why | Prereqs |
|---|---------|--------|-----|---------|
| 6 | **Share/Export Meeting Summaries** | S (1-3d) | Public read-only link. Non-users see value → sign up. Cheapest growth lever. | None |
| 7 | **Email Notifications** | S (1-3d) | "Your meeting summary is ready" + action item digest. Drives re-engagement. | SMTP setup |
| 8 | **Audio Upload + Synced Playback** | M (1-2wk) | Core UX gap. Users record on phone, upload later. Click transcript → jump to audio. | #1, #5 |

### Phase D: Refinement (Week 7+)

| # | Feature | Effort | Why |
|---|---------|--------|-----|
| 9 | **Wire Frontend Artifact Renderers** | S (1-3d) | Mermaid + Recharts npm packages installed but not wired. Core value prop invisible. |
| 10 | **Split main.tsx into Route Components** | M (1-2wk) | 1299-line monolith. Adopt React Router, extract page components. Unblocks all frontend work. |
| 11 | **Google Calendar Integration** | M (1-2wk) | Auto-create meetings from calendar. Embeds into daily workflow. |
| 12 | **Speaker Diarization** | M-L (1-3wk) | "Who said what?" top-3 user request. pyannote.audio on CPU (slow but free). |

### Defer (until revenue or validation)
- Monolithic Django app split (high effort, low user impact)
- Bot joining Zoom/Meet/Teams (recall.ai API = $, XL complexity)
- JWT auth (session cookie works)
- Multi-language ASR (validate market first)

---

## Competitive Positioning (how to talk about Khanect)

| Competitor | Their Story | Khanect's Story |
|------------|-------------|-----------------|
| Fireflies | "AI notetaker for sales teams" | "AI copilot that builds artifacts during meetings" |
| Granola | "Bot-free meeting notes" | "Bot-free + local AI + visual outputs" |
| Otter | "Real-time transcription" | "Real-time generation (diagrams, charts, slides)" |
| Fathom | "Unlimited free recordings" | "Your data never leaves your infrastructure" |

**One-line pitch**: "Khanect generates diagrams, charts, and slides during your meetings — all on your own server."

---

## Sustainability Checklist for Solo Dev

- [x] Premium pricing from day 1 ($14-29/mo recommended)
- [x] No credit systems, no hidden caps (learn from Fireflies/Otter complaints)
- [ ] Free tier: unlimited basic recordings + limited advanced features (Fathom model)
- [ ] Transparent accuracy: show confidence scores, flag uncertain segments
- [ ] Privacy-first marketing: "Your data never leaves your infrastructure"
- [ ] Build in public: share roadmap, revenue (if comfortable)
- [ ] Add analytics: track which features users actually use (before building more)
- [ ] Interview 3-5 beta users before building Phase B features

---

## Sources
- `docs/history/subagents/2026-05-24/context.md` — Full codebase audit (scout subagent)
- `docs/architecture/research-competitors.md` — Competitor landscape, sustainability patterns, local AI state, UX patterns (researcher subagent)
- `docs/architecture/research-feasibility.md` — Feature prioritization matrix with complexity + dependencies (researcher subagent)
- Context files: `docs/history/subagents/2026-05-24/context.md`, `docs/architecture/research-competitors.md`, `docs/architecture/research-feasibility.md`.
