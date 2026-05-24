# Research: Khanect Command Next Feature Prioritization

**Date:** 2026-05-23  
**Context:** Production beta live. PRD Phases 1-5 substantially built. Phase 6 partially done.  
**Question:** What to build next?

---

## Summary

Highest-impact next feature: **cross-meeting search + durable memory** (M, 1-2 weeks). This is THE sticky feature in meeting AI — users build data they can't leave. Fireflies' Global AskFred (cross-meeting + web search) helped drive them to $1B valuation. Khanect already has pgvector, embeddings, and durable memory scaffolding — cross-meeting semantic search is low-hanging fruit. Second: **action item tracking with status** (S, 1-3 days) — tiny effort, transforms from "extract and forget" to workflow tool. Third: **share/export** (S, 1-3 days) — viral growth mechanism, zero AI cost.

---

## Competitive Intelligence

### What Makes Meeting Tools Sticky (2026 Landscape)

1. **Cross-meeting search / organizational memory** — Fireflies Global AskFred, Otter cross-meeting search, Flownote contextual AI chat. Users who can ask "what did we decide about pricing?" across 50 past meetings never leave. [Source](https://guide.fireflies.ai/articles/1512776728-learn-about-global-askfred) [Source](https://www.flownote.ai/contextual-ai-chat)
2. **Action item tracking to completion** — imeetly, Perfony, Claryti all emphasize decisions + action items + owners + deadlines that persist beyond the meeting. Not just extraction — workflow. [Source](https://imeetly.app/) [Source](https://www.perfony.com/en/automatic-ai-summary/)
3. **Real-time web search during meetings** — Fireflies' $1B moment came from Perplexity partnership (Talk to Fireflies). Live research mid-meeting = magical demo. Khanect already has SearXNG research. [Source](https://fireflies.ai/blog/talk-to-fireflies-perplexity/)
4. **Integrations (CRM, Slack, Notion, GitHub)** — Fireflies dominates sales teams through Salesforce/HubSpot sync. Otter wins on breadth. Integrations are moat. [Source](https://neuronad.com/fireflies-vs-otter/)
5. **Privacy / local-first** — Granola's differentiator: no bot joins, local audio processing. Khanect's self-hosted local AI story is stronger but needs to be marketed. [Source](https://www.granola.ai/blog/ai-notetaker-participant-privacy-consent)
6. **Meeting playback with synced transcript** — Fathom's highlight clipping (shareable 90-second video segments). Standard expectation now. [Source](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)
7. **Canvas / visual collaboration** — Miro Canvas 26, Zoom AI Whiteboard. AI generates diagrams from meeting context. Khanect's canvas scenes + Mermaid generation is ahead here. [Source](https://miro.com/blog/canvas-26-product-highlights/)

### Khanect's Differentiated Position vs Competitors

| Capability | Fireflies | Granola | Otter | Khanect |
|---|---|---|---|---|
| Bot joins meeting | Yes | No (system audio) | Yes | Not yet |
| Cross-meeting search | Yes (AskFred) | No | Yes | **Not yet** |
| Real-time web research | Yes (Perplexity) | No | No | **Yes (SearXNG)** |
| Agentic artifact generation | No | No | No | **Yes (Mermaid/chart/PPTX)** |
| Canvas/visual scenes | No | No | No | **Yes** |
| Self-hosted / local AI | No | Partial (Mac local) | No | **Yes (CPU VPS)** |
| Durable memory concept | No | No | No | **Yes (planned)** |
| Action item tracking | Basic | No | Basic | **Not yet (status)** |
| Price | $10-19/mo | $14/mo | $8.33/mo | Your call |

Khanect's unique wedge: **agentic artifact generation during meetings** + **privacy-first self-hosted local AI**. No competitor does Mermaid/chart/PPTX generation mid-meeting from voice commands. This is the demo that sells.

---

## Findings

### 1. Cross-Meeting Semantic Search — Highest Impact, Moderate Effort

Khanect already has pgvector, FastEmbed/bge-small, KnowledgeChunk, DurableMemory, and MeetingSummary models. Adding cross-meeting search means: index all meeting summaries + decisions + action items + knowledge chunks into a workspace-scoped vector space, then expose a chat/search endpoint. This is what Fireflies built Global AskFred for. Users accumulate meeting data and can't leave — the definition of sticky. [Source](https://fireflies.ai/blog/talk-to-fireflies-perplexity/)

**What's already built:** pgvector with embeddings pipeline, KnowledgeChunk model, DurableMemory model, MeetingSummary model, SearXNG research agent (search query infrastructure).

**What's missing:** A unified cross-meeting embedding index, a search/chat endpoint that queries across all meetings in a workspace, and UI for "ask anything across my meetings."

### 2. Action Item Status Tracking — Tiny Effort, Large Perceived Value

ActionItem model exists. Currently extraction-only. Adding `status` (open/in_progress/done/cancelled), `due_date`, `assignee_name`, and a workspace-level action item list view transforms the product from "meeting notes" to "meeting workflow." This is what tools like imeetly and Perfony sell as their core value. [Source](https://imeetly.app/)

**What's already built:** ActionItem model, agent extraction pipeline, WebSocket events for action_item.created.

**What's missing:** Status field + state machine, due_date, assignee, workspace action item dashboard, ability to mark done, cross-meeting action item view.

### 3. Share/Export Meeting Summaries — Zero AI Cost, Viral Growth

Generate a public read-only link for a meeting summary (decisions, action items, artifacts). Export as Markdown or PDF. Non-users see the value → sign up. This is the cheapest growth lever for B2B SaaS. [Source](https://www.zulbera.com/insights/how-to-build-saas-mvp/)

**What's already built:** MeetingSummary model, artifact download endpoints, PPTX generation.

**What's missing:** Public share token model, read-only share view, PDF export pipeline (weasyprint or similar), Markdown export.

### 4. Audio Recording Upload + Synced Transcript Playback — Core UX Gap

Users record meetings on their phone/Zoom and want to upload the audio file afterward. Currently Khanect supports live streaming only. Adding file upload → STT pipeline with synced transcript playback (click timestamp → jump to audio position) closes the most common user workflow. Fathom's highlight clipping is built on this. [Source](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)

**What's already built:** AudioChunk model, STT pipeline, TranscriptSegment with timestamps, Celery STT queue.

**What's missing:** Full audio file upload endpoint (not chunked), file storage (local or S3), audio player with waveform, transcript-audio sync in frontend.

### 5. Object Storage Integration — Unblocks 4+ Features

Artifact downloads, audio file storage, exported PDFs, uploaded context documents — all need durable file storage. Currently using local disk (Docker volume), which is fragile. MinIO (self-hosted, ~128MB RAM) or Backblaze B2 ($6/TB/month) gives S3-compatible storage. Unblocks: audio upload, artifact downloads, PDF export, meeting exports, backup offsite. [Source](https://docs/coditect.ai/projects/dev-context/adr-001-hybrid-architecture) — pattern from similar hybrid arch.

**What's already built:** Local file storage for uploads, artifact file generation (PPTX).

**What's missing:** S3-compatible storage backend, django-storages integration, migration of existing files, presigned URLs for downloads.

### 6. Automated Backup/Restore — Trust Prerequisite

PRD Phase 6 explicitly requires: "Backup/restore test required before production users." Currently untested. For a tool that stores organizational memory, data loss = instant churn. Automated daily pg_dump + tested restore script is 1-3 days and removes existential risk. [Source - PRD Section 19](docs/product/PRD.md)

**What's already built:** PostgreSQL running, Docker volumes.

**What's missing:** pg_dump cron, offsite copy (S3/SFTP), restore script, backup verification test, backup status monitoring.

### 7. Monitoring Dashboard — Operator Visibility

Queue depth per Celery queue, dead-letter count, provider health status, disk usage, WebSocket connections, STT latency. Currently operator must SSH in. A simple admin dashboard (even Django admin with custom views) prevents silent failures. PRD Section 11 requires this. [Source - Reliability Plan Section 11](docs/architecture/reliability-hardening-plan.md)

**What's already built:** ProviderHealth model, JobRun model, Celery queues, structured logging.

**What's missing:** Aggregation views, health check endpoints aggregated, admin dashboard UI, alert thresholds, dead-letter inspection UI.

### 8. Email Notifications — Engagement + Retention

Send meeting summary via email when meeting ends. Action item reminders (daily digest). "Your meeting summary is ready" drives re-engagement. Every competitor does this. [Source](https://www.zulbera.com/insights/how-to-build-saas-mvp/) — "Basic email notifications for critical events" is pre-50-users must-have.

**What's already built:** MeetingSummary model, meeting end workflow.

**What's missing:** Email backend (SMTP/SendGrid), email templates, meeting summary email trigger, unsubscribe, email preference settings.

### 9. Google Calendar Integration — Acquisition + Habit Formation

Auto-create meeting sessions from Google Calendar events. Meeting title, time, attendees pre-populated. This embeds Khanect into daily workflow. Fireflies/Otter/Granola all have this. OAuth integration complexity is medium but well-documented. [Source](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)

**What's already built:** MeetingSession model with start/end timestamps, workspace model, user accounts.

**What's missing:** Google OAuth flow, Calendar API integration, webhook for event changes, calendar sync UI, IntegrationCredential model.

### 10. Speaker Diarization — Quality of Life

"Who said what?" is a top-3 user request in every meeting tool. Currently TranscriptSegment has a speaker field but no diarization. Options: (a) pyannote.audio on CPU (slow but free), (b) simpler heuristics (audio channel separation), (c) paid API later. PRD marked this as non-MVP but user demand is high. [Source](https://github.com/pretyflaco/vezir) — open-source meeting tools all tackle this.

**What's already built:** TranscriptSegment.speaker field, AudioChunk model, STT pipeline.

**What's missing:** Diarization model integration, speaker embedding storage, diarization pipeline in STT queue, UI for speaker labels.

---

## Prioritization Matrix

Features ranked by **User Value per Engineering Hour** (V/E), with secondary weights for prerequisites and reliability.

| Rank | Feature | V/E | Complexity | Prereqs | Reliability Impact | PRD Phase | Confidence |
|------|---------|-----|------------|---------|--------------------|-----------|------------|
| **1** | Cross-Meeting Search + Durable Memory | ⭐⭐⭐⭐⭐ | M (1-2wk) | None | Low | New (beyond P6) | H |
| **2** | Action Item Status Tracking | ⭐⭐⭐⭐⭐ | S (1-3d) | None | Low | P6 enhancement | H |
| **3** | Share/Export Meeting Summaries | ⭐⭐⭐⭐ | S (1-3d) | None | Low | P6 | H |
| **4** | Audio Recording Upload + Playback | ⭐⭐⭐⭐ | M (1-2wk) | #5 Object Storage | Low | New (beyond P5) | H |
| **5** | Object Storage (S3-compatible) | ⭐⭐⭐⭐ | S (1-3d) | None | **High** (unblocks 4+) | P6 infra | H |
| **6** | Automated Backup/Restore | ⭐⭐⭐ | S (1-3d) | None | **Critical** (data safety) | P6 required | H |
| **7** | Monitoring Dashboard | ⭐⭐⭐ | S-M (3-5d) | None | **High** (prevents silent failures) | P6 required | H |
| **8** | Email Notifications | ⭐⭐⭐ | S (1-3d) | SMTP setup | Medium (engagement) | New | H |
| **9** | Google Calendar Integration | ⭐⭐⭐ | M (1-2wk) | OAuth, #8 Email | Medium (habit) | Beyond MVP | M |
| **10** | Speaker Diarization | ⭐⭐ | M-L (1-3wk) | None | Low | Non-MVP | L |

### Execution Order (Dependency-Aware)

```
Week 1-2:  #5 Object Storage → #6 Backup/Restore → #7 Monitoring
           (Reliability foundation. Trust prerequisite for users.)

Week 2-3:  #2 Action Item Tracking → #1 Cross-Meeting Search
           (THE sticky feature combo. Users stay because their data is here.)

Week 3-4:  #3 Share/Export → #8 Email Notifications
           (Growth + engagement. Share link = free acquisition.)

Week 5-6:  #4 Audio Upload + Playback
           (Core UX gap closed. Meets user expectation.)

Week 7+:   #9 Calendar Integration → #10 Diarization
           (Longer bets. Validate demand first.)
```

---

## Sources

### Kept
- Fireflies Global AskFred Docs (https://guide.fireflies.ai/articles/1512776728-learn-about-global-askfred) — Cross-meeting search implementation pattern, competitive benchmark
- Fireflies $1B + Perplexity Partnership (https://fireflies.ai/blog/talk-to-fireflies-perplexity/) — Real-time web search as differentiator
- AI Meeting Tools Comparison 2026 (https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026) — Competitive feature matrix, pricing, sticky features
- Best AI Meeting Tools 2026 (https://awesomeagents.ai/tools/best-ai-meeting-tools-2026/) — Feature maturity curve, what "good" looks like in 2026
- imeetly — Meeting Memory Layer (https://imeetly.app/) — Action item tracking + decisions as core product
- Perfony — Auto Minutes (https://www.perfony.com/en/automatic-ai-summary/) — Action items with owners + deadlines as primary value prop
- SaaS MVP Feature Prioritization (https://www.zulbera.com/insights/how-to-build-saas-mvp/) — Solo dev pre-50-user must-haves (auth, billing, email, admin)
- Micro SaaS Solo Founder Blueprint 2026 (https://www.mrrstory.com/blog/how-to-build-a-micro-saas-in-2026-the-complete-solo-founder-blueprint) — Feature sequencing for solo devs
- Miro Canvas 26 (https://miro.com/blog/canvas-26-product-highlights/) — AI canvas/visual generation as emerging category
- Granola Privacy Approach (https://www.granola.ai/blog/ai-notetaker-participant-privacy-consent) — Privacy as differentiator, relevant to Khanect's local-AI story
- Khanect PRD v0.6 (docs/product/PRD.md) — Feature phases, acceptance criteria, data models
- Khanect Reliability Plan (docs/architecture/reliability-hardening-plan.md) — Required hardening items, queue design, backup requirement
- Khanect Dependency Audit (docs/architecture/dependency-audit-may-2026.md) — CPU-only constraints, model capabilities

### Dropped
- OpenOats/GitHub (https://github.com/yazinsai/OpenGranola) — Open-source Granola clone; interesting but not strategically relevant
- Local LLM Meeting Summary scripts (multiple GitHub repos) — Confirm small-model viability but don't change prioritization
- Boardcast/Devpost — Classroom tool, not meeting SaaS
- Meeting Sidekick (rajpdus) — Early-stage hackathon project, not competitive

---

## Gaps

1. **User feedback unknown.** No user interviews or usage analytics cited. Actual feature demand should be validated with beta users before building. Recommended: add simple event tracking (which features used, time spent) then interview 3-5 beta users.

2. **Pricing model not set.** Feature prioritization shifts based on monetization. If usage-based (per meeting minute), cross-meeting search is premium tier. If per-seat SaaS, action items + calendar integration matter more. Recommend deciding pricing before building beyond #1-3.

3. **Bot-joining meetings (Zoom/Google Meet/Teams) not evaluated.** This is the #1 competitive feature missing. Requires recall.ai API ($) or browser extension. Complexity XL. Deliberately excluded from top 10 because cost + complexity don't fit solo-dev CPU-only constraint. Revisit after revenue.

4. **Multi-language ASR demand unknown.** If target market is non-English, transcription quality may matter more than feature breadth.

5. **Local LLM accuracy for extraction tasks.** No benchmark data for qwen3:1.7b on action item extraction accuracy. If extraction quality is poor, #2 Action Item Tracking may need human review step or model upgrade before it's useful.

---

## Supervisor Coordination

No blockers. Research complete. Ready for review.
