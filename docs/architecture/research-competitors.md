# Research: AI Meeting Assistants & Sustainable Solo SaaS — May 2026

## Summary

Meeting AI market split into four philosophies: invisible/bot-free (Granola/Fathom), sales analytics (Fireflies), real-time collab (Otter), free-first (Fathom). Table stakes: transcription + summary + action items. Differentiator: capture mode flexibility, human-AI note blending, CRM depth, or pricing generosity. Solo SaaS sustainability formula: micro-niche, premium pricing (~$14-29/mo), low churn (<3%/mo), $30-150/mo infra. Local CPU AI viable: Qwen3-1.7B/4B on Ollama handle meeting summarization on 8GB RAM; faster-whisper INT8 plus tiny.en handles STT real-time.

---

## 1. Competitor Features — Table Stakes vs Differentiator (2026)

### Table Stakes (every serious tool ships these)
- Zoom/Meet/Teams bot join with calendar auto-sync
- Post-meeting AI summaries with action items
- Speaker identification/labels
- Slack/Notion sharing
- Basic CRM sync (HubSpot/Salesforce)
- Search across past meetings

Source: [Luminix 2026 comparison](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)

### Genuinely Differentiated Features

| Tool | Differentiator | Price | G2 Score | Best For |
|------|---------------|-------|----------|----------|
| **Fathom** | Unlimited free recordings + bot-free mode (Apr 2026) + 30-sec summaries + highlight clipping | Free (unlimited) / $15-19/mo | 5.0/5 (6K+ reviews) | Individuals, freelancers |
| **Granola** | No bot — captures system audio + augments *your* typed notes with AI. Hybrid human-AI | Free (30d history) / $14/user/mo | Not listed | Founders, execs, consultants |
| **Fireflies** | 50+ CRM integrations, "AskFred" cross-meeting Q&A, Voice Agents (2026), conversation intelligence | $10-29/user/mo + AI credits | 4.8/5 (706+ reviews) | Sales teams, RevOps |
| **Otter.ai** | Real-time live captions + collaborative transcript editing *during* meeting, Conversational Knowledge Engine | Free (300min/mo) / $8.33-30/mo | 4.4/5 (462 reviews) | Remote teams, education |
| **tl;dv** | Unlimited free tier (10 lifetime AI notes), Google Meet focus | Free / $18/mo | — | Google Meet teams |
| **MeetGeek** | Middle ground: analytics + unlimited transcription on paid tiers | $10-17/user/mo | — | SMBs, mixed teams |

Source: [Luminix Report 1](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026), [Tool Vetting 2026](https://www.toolvetting.com/otter-ai-vs-fireflies-ai-vs-fathom-vs-meetgeek-vs-tldv-comparison/), [UseCarly 2026](https://www.usecarly.com/blog/otter-vs-fireflies-vs-fathom/)

### Key Shift: Bot-Free Is Now Competitive Requirement
- Fathom added bot-free mode April 2026 (audio-only, transcription-only, or full video bot) — directly closing Granola's privacy moat. [Source](https://techcrunch.com/2026/04/15/fathom-adds-a-bot-less-meeting-mode-in-a-bid-to-take-on-granola/)
- Granola raised $125M Series C at $1.5B valuation Feb 2026 — validates bot-free category. [Source](https://tldv.io/blog/granola-review/)
- Visible bot now social liability in client-facing calls. Users describe Fireflies bot as "like trying to remove a deer tick." [Source](https://www.itsconvo.com/blog/fireflies-ai-review)

### Vertical-Specific Tools Emerging
- Financial advisor platforms (Jump, Zocks, Zeplyn, Mili) — 14 AI notetakers adopted in 2026 vs 1 in 2025. Score higher on compliance automation than generic tools. [Source](https://wealthtechtoday.com/2026/05/08/ai-notetakers-financial-advisors-2026/)
- Generic tools win quick personal notes but lose to specialized platforms automating workflows like account opening from transcripts.

---

## 2. User Complaints & Wishlist

### Top Complaints (across Reddit, G2, Trustpilot, ProductHunt)

1. **Accuracy gap between marketing (95%+) and reality (62-92%)** — In real meetings with noise/accents/crosstalk, average platforms hit 62%. Even clean environments drop to 80-92%. [Source](https://sonix.ai/resources/ai-transcription-accuracy-trends/), [PickGeniusLab testing](https://pickgeniuslab.com/ai-meeting-assistants-compared-otter-vs-fireflies-vs-fathom-2026/)

2. **Visible bot kills candor** — 84% of users alter speech when AI is recording. Clients pause and ask "who is that?" Fireflies bot changes meeting dynamics. [Source](https://www.itsconvo.com/blog/fireflies-ai-review), [Luminix Report 5](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)

3. **AI credit nickel-and-diming (Fireflies)** — Paying subscription doesn't unlock unlimited AI. Heavy AskFred usage burns credits requiring paid top-ups ($5/50 credits). "Can quietly double your monthly bill." [Source](https://www.toolvetting.com/fireflies-ai-review/)

4. **Otter.ai minute caps + billing dark patterns** — 300 min/mo free burns fast. Trustpilot: unauthorized recurring charges after cancellation, no phone support. [Source](https://www.trustpilot.com/review/otter.ai)

5. **Summaries stiff, generic, hallucinate** — Fathom summaries called "soulless." Granola "over-creates" when notes sparse. Otter misses context, over-emphasizes small talk. Social workers report "gibberish" transcripts. [Source](https://www.theguardian.com/education/2026/feb/11/ai-tools-potentially-harmful-errors-social-work)

6. **Speaker attribution fails in groups** — 11-13% diarization error rates. Otter ~30% misattribution in multi-person calls. Granola degrades past 4 speakers. [Source](https://circleback.ai/blog/how-ai-meeting-notes-work), [PickGeniusLab](https://pickgeniuslab.com/ai-meeting-assistants-compared-otter-vs-fireflies-vs-fathom-2026/)

7. **Privacy/legal fears block adoption** — 46-50% of workers cite privacy as top barrier. Otter under class action (Brewer v. Otter.ai, filed Aug 2025). Fireflies sued under BIPA (Dec 2025). Chapman University banned Read AI. [Source](https://www.sgrlaw.com/client-alerts/ai-note-takers-biometric-privacy-and-the-battle-over-bipa-damages-what-businesses-need-to-know-now/)

8. **Tools shift work, don't eliminate it** — Users must cross-check transcripts for errors/hallucinations, defeating time-saving purpose. Expert analysis: tools "not mature enough" for single-source-of-truth. [Source](https://www.careful.industries/blog/2025-11-nine-risks-caused-by-ai-notetakers)

### User Wishlist (what would make them switch/pay)

- **Bot-free capture** with per-meeting choice (Fathom now does this, Granola native)
- **Honest accuracy** — show confidence scores, flag uncertain segments
- **Editable, auditable outputs** — human-in-the-loop, not fully automated
- **Transparent pricing** — no credit systems, no hidden caps
- **Privacy-first** — local processing, no audio storage, no training on data
- **Better speaker attribution** in groups of 3-8 people
- **Domain-specific** understanding (jargon, industry context)
- **Bulk export/offboarding** — Fathom lacks this, creates resentment lock-in
- **Multi-tool coexistence** — power users run 2 tools (e.g., Granola + Fireflies). Export/import between tools. [Source](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)

Sources: [Reddit r/AiNoteTaker May 2026](https://www.reddit.com/r/AiNoteTaker/comments/1t6z6ta/i_tried_5_ai_meeting_tools_heres_where_each_one/), [Luminix Report 2](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)

---

## 3. Sustainability Patterns for Bootstrapped/Solo SaaS

### Core Formula
- **Narrow problem focus** — solve one pain deeply, not generic transcription+summary. [Source](https://monolit.sh/blog/lessons-indie-hackers-hit-10k-mrr-solo-2026)
- **Premium pricing** — "most solo SaaS founders undercharge." $14-29/mo sweet spot. Higher prices = better customers + lower support + acquisition margin. [Source](https://www.opc.community/blog/how-to-run-a-saas-alone)
- **Churn as #1 lever** — reduce monthly churn from 8%→3% = customer stays 4x longer. 3% monthly churn = 33-month avg customer lifetime. [Source](https://www.alexcloudstar.com/blog/saas-churn-reduction-solo-founder-2026/)
- **Profitability from day 1** — target 15-25% net profit margin. Customer payback period < 6 months critical (no VC cash for acquisition). [Source](https://nstarfinance.com/resources/bootstrapped-saas-financial-playbook)
- **Infra $30-150/mo** — Fly.io, Supabase, Railway, Hetzner. Near-zero at solo scale. [Source](https://novvista.com/the-indie-developers-guide-to-building-a-one-person-saas-in-2026/)

### Revenue Milestone Realities
- $0→$1K MRR: 6-18 months for devs without audience
- $1K→$10K MRR: further 12-24 months
- 63% who reach $1K never hit $10K. #1 reason: founder attention split (day job + product + support). [Source](https://jakeinsight.com/side-income/2026-03-14-indie-hacker-revenue-milestones-1k-to-10k-mrr/)
- 92% of SaaS startups die within 3 years, mostly from distribution failures. [Source](https://awesomeagents.ai/guides/solo-saas-founder-guide-2026/)
- 95% of micro-SaaS reach profitability in first year. [Source](https://www.opc.community/blog/micro-saas-for-solo-founders-2026-guide)

### Behaviors of $10K MRR Solo Founders
1. Narrow problem focus (not "meeting assistant" — "action-item tracking for consultants")
2. Build in public → compounding distribution
3. Radical transparency (pricing, roadmap, revenue)
4. Protected build time (deep work blocks)
5. Premium from day 1 — free tier for adoption, paid for value

Source: [Monolit Lessons](https://monolit.sh/blog/lessons-indie-hackers-hit-10k-mrr-solo-2026)

### Pricing Models Ranked by User Complaints (least→most)
1. **Unlimited free tier + feature paywall** (Fathom) — least complaints, best adoption
2. **Per-user flat subscription** (Granola, Notion bundled) — clear, predictable
3. **Per-seat with free viewers** (Avoma, MeetGeek) — scales well for teams
4. **Minute caps** (Otter) — heavy frustration from frequent users
5. **AI credit add-ons** (Fireflies) — feels like hidden cost, erodes trust

Source: [Luminix Report 6](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)

---

## 4. State of Local/CPU AI in 2026

### New Models Since Qwen2.5:3b / Llama3.2:3b

| Model | Size | Context | CPU Viability | Notes |
|-------|------|---------|---------------|-------|
| **Qwen3-1.7B** | 1.7B | 32K | Excellent (2-4GB RAM) | Apache 2.0, thinking mode, strongest <2B model. Replacement for qwen2.5:3b for lightweight tasks. [HuggingFace](https://huggingface.co/Qwen/Qwen3-1.7B) |
| **Qwen3-4B** | 4B | 32K | Good (4-6GB RAM Q4) | Thinking mode, strong instruction following. Sweet spot for CPU meeting summarization. [LLMHardware](https://llmhardware.io/guides/qwen3-hardware-requirements) |
| **Qwen3-8B** | 8B | 128K | Marginal on 8GB | "Best 8B model available." Needs ~6GB at Q4_K_M. Borderline for VPS with 8GB total. |
| **Qwen3.6-27B** | 27B | 262K | No (needs GPU) | Apache 2.0, 77.2 SWE-bench. ~17GB at Q4. Not for CPU-only VPS. [InsiderLLM](https://insiderllm.com/guides/qwen-3-6-local-ai-guide/) |
| **Qwen3.6-35B-A3B** | 35B MoE | 128K | No | MoE, only ~3B active per token but still heavy. |

**Key finding**: Qwen3-1.7B and Qwen3-4B are drop-in upgrades to qwen2.5:3b and llama3.2:3b. Both use Apache 2.0, support "thinking mode" (toggle reasoning on/off same weights), and run on CPU via Ollama.

### CPU vs GPU Inference Reality (2026 Benchmarks)

Source: [PocketClaw GPU vs CPU Guide](https://pocketclaw.dev/guides/gpu-vs-cpu-self-hosted-ai-when-each-wins)

- **1B-3B models**: CPU competitive with GPU. 10-25 tok/s on modern 32-core CPU. GPU advantage minimal.
- **7B models**: GPU wins but CPU workable (5-10 tok/s on good CPU).
- **13B+**: GPU effectively required for interactive use.
- **For meeting summarization** (batch, not streaming chat): CPU on 1B-4B models perfectly adequate.

### Quantization State (2026)
- **Q4_K_M remains standard**: 4-bit mixed-precision, ~92-95% of FP16 quality. Fits 7B in 4.1GB, 1.7B in ~1.5GB. [Source](https://vucense.com/dev-corner/gguf-quantization-explained-q4-k-m-vs-q8-0-vs-f16-2026/)
- **AutoRound INT4** (new for Qwen3.6): selective quantization, preserves critical weights in full precision. Reduces latency spikes in speculative decoding. [Source](https://dasroot.net/posts/2026/04/efficient-quantization-qwen3-6-autoround-int4/)
- **INT8 for CPU STT**: faster-whisper INT8 on CPU = 2x faster than openai-whisper, same accuracy. tiny.en model processes 5-min audio in ~55s on 4 CPU threads. [Source](https://github.com/SYSTRAN/faster-whisper/blob/master/README.md)

### Local STT: faster-whisper
- Still the production default for local STT in 2026. [Source](https://localaimaster.com/blog/faster-whisper-guide)
- **CPU caveat**: v1.1.0 slightly slower than v1.0.3 on CPU (~1m2s vs 55s for 5-min audio on Ryzen 5950X). Pin to v1.0.3 for CPU deployments. [Source](https://github.com/SYSTRAN/faster-whisper/issues/1167)
- **Model recommendation**: `tiny.en` for near-realtime (5-10 sec chunks), `base.en` for better accuracy. Both fit in <1GB RAM.
- **Apple Silicon note**: INT8 slower than float16 on M1/M2/M3. Irrelevant for Intel/AMD CPU VPS.

### Local LLM Stack Recommendation for Khanect Command (8GB VPS)
```
STT: faster-whisper v1.0.3 + tiny.en (INT8, CPU)
LLM: Ollama + Qwen3-1.7B (Q4_K_M) for summarization/action items
     Ollama + Qwen3-4B (Q4_K_M) for deeper analysis when RAM allows (~3GB)
Embeddings: FastEmbed + bge-small-en-v1.5 (unchanged — still best CPU option)
```

[Source for local LLM stack](https://dev.to/studiomeyer_io/local-llms-in-2026-what-actually-works-on-consumer-hardware-50me)

---

## 5. UI/UX Patterns for AI Copilots in 2026

### 10 Core Patterns

Source: [Mantlr — Designing for AI Agents (2026)](https://mantlr.com/blog/designing-for-ai-agents-ux-patterns-2026)

1. **Intent Preview** — Show what AI is about to do before executing. "I'll summarize this as: [preview]"
2. **Autonomy Dial** — Let users set how much AI acts autonomously (suggest→draft→auto-execute). Per-meeting or per-feature.
3. **Handoff with Context** — When AI needs human, pass full context. Not "an error occurred."
4. **Structured Outcome Log** — Not wall of text. Scan-able, structured output with sections.
5. **Progressive Capability Disclosure** — Don't show all features upfront. Reveal as user demonstrates need.
6. **Uncertainty States** — Show confidence. Flag when AI is unsure. "I'm 60% confident about this action item."
7. **Human Override Affordances** — Easy edit, reject, redo on every AI output. One-click.
8. **Consistent Output Structure** — Same format every time. Builds trust through predictability.
9. **Explainability Signals** — Why did AI summarize this way? Link to transcript segments.
10. **No Loading States That Lie** — Don't show spinner for unpredictable durations. Show progress, partial results.

Source: [925 Studios AI UX Guide](https://www.925studios.co/blog/ai-product-ux-design-patterns)

### Meeting-Specific UX Patterns

Source: [Zoom Bot UX Patterns (Codimite)](https://codimite.ai/blog/building-zoom-bots-that-people-dont-hate-ux-patterns-for-in-meeting-assistance/)

- **Strict interruption rules** — bot speaks only when explicitly addressed or at designated moments
- **Social presence minimal** — if bot must be visible, show as minimal indicator, not full participant tile
- **"Bot-free" perception even when bot exists** — Granola/Fathom approach: capture audio locally, no meeting participant
- **Pre-meeting consent flow** — inform all participants, not just host
- **Post-meeting delivery timing** — summaries in 30 seconds, not 5 minutes

### AI Copilot Design Mistakes (2026)

Source: [925 Studios](https://www.925studios.co/blog/ai-product-ux-design-patterns)
- No loading state or fake progress bars
- "Magic" outputs with no explanation
- No undo/edit capability
- Treating AI output as final (should always be draft)
- Over-automation without user control
- Generic summaries that ignore user's personal note style

### What Works for Meeting Copilots Specifically
- **Granola's hybrid model**: User types rough notes, AI expands. Users control structure; AI fills gaps. Highest user satisfaction for "I own my notes" feel. [Source](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)
- **Fathom's highlight clipping**: 90-second shareable video segments. More practical than full recordings. [Source](https://help.fathom.video/en/articles/295424)
- **Otter's real-time collaborative transcript**: Multiple people highlight/comment during meeting. Transcript as shared workspace, not artifact. [Source](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)
- **Fireflies' "AskFred"**: Chat with months of meetings. "What objections did prospects raise about pricing in Q1?" Cross-meeting intelligence. [Source](https://fireflies.ai/)

### Figma x Google Cloud: Agentic Tool Design Principles

Source: [Figma Blog](https://www.figma.com/blog/how-to-design-agentic-tools-for-work/)
- "User's focus should always be on their goal, not on managing AI"
- AI should feel approachable yet powerful
- In business context: make complex, collaborative, high-stakes work feel intuitive
- Earn trust before asking for autonomy

---

## 6. Strategic Takeaways for Khanect Command

### Opportunity Space (where competitors are weak)
1. **Bot-free + local-first as default** — Granola pioneered, Fathom copied. No one does *fully local CPU processing* as selling point. "Your data never leaves your infrastructure" resonates with 46-50% of workers citing privacy as barrier.
2. **Honest accuracy** — All tools claim 95%+. Reality is 62-92%. Compete on *transparency*: show confidence, flag uncertain segments, let users correct.
3. **Hybrid human-AI notes** — Granola's approach validated by $1.5B valuation. Augmenting, not replacing, human notes.
4. **Vertical specialization** — Financial advisor tools jumped from 1→14 in one year. Pick a niche underserved by generic tools (consultants? legal? therapists?).
5. **Multi-tool coexistence** — Power users run 2 tools. Build import/export, not walled garden.

### Risk Factors
- **Notion AI bundling** — If Notion includes meeting notes in existing $20/user plan, standalone tools lose to ecosystem lock-in.
- **Zoom/Google Meet built-ins** — Platform-native transcription improving. Differentiate on post-meeting intelligence, not raw transcription.
- **Legal exposure** — Otter and Fireflies under class action. Bot-based capture = legal risk. Local processing = defensible position.
- **Commoditization speed** — a16z investor notes "voice-scribe commoditization forces AI note tools to deepen into systems of record." [Source](https://x.com/illscience/status/1922381958975520809)

### Pricing Guidance
- Free tier: unlimited basic recordings + limited advanced summaries (Fathom model). Wins adoption.
- Paid: $14-19/mo individual, $19-29/mo team. Transparent, no credits.
- Avoid: minute caps (Otter complaints), AI credits (Fireflies complaints), sudden history deletion (Granola 30-day limit).
- Per-user flat subscription generates least complaints.

### Local AI — What's Realistic on 8GB VPS
- STT: `faster-whisper` + `tiny.en` INT8 on CPU. ~1-2x realtime for chunked audio. Works.
- Summarization: `Qwen3-1.7B` Q4_K_M via Ollama. Batch (not streaming chat). ~10-15 tok/s on 2 vCPU.
- Deeper analysis: `Qwen3-4B` Q4_K_M when RAM allows (~3GB model). Use sparingly, async via Celery.
- Embeddings: `bge-small-en-v1.5` via FastEmbed. Stable, fast, <500MB.
- **Breakthrough**: Qwen3 thinking mode lets same model toggle between fast chat and deeper reasoning. No need for separate models.

---

## Sources

### Kept (critical, cited inline)
- **Luminix Industry Analysis 2026** — Most comprehensive comparison. Covers features, user feedback, pricing, failure modes across 6 reports. [Link](https://www.useluminix.com/reports/industry-analysis/ai-meeting-notes-comparison-granola-vs-otter-vs-fireflies-vs-fathom-2026)
- **PocketClaw GPU vs CPU Guide 2026** — Benchmarks CPU inference viability for 1B-32B models. Directly answers "CPU good enough?" [Link](https://pocketclaw.dev/guides/gpu-vs-cpu-self-hosted-ai-when-each-wins)
- **Local LLMs 2026 (DEV.to)** — Realistic consumer hardware expectations, Ollama stack recs. [Link](https://dev.to/studiomeyer_io/local-llms-in-2026-what-actually-works-on-consumer-hardware-50me)
- **Mantlr UX Patterns 2026** — 10 agentic UX patterns. Actionable for copilot design. [Link](https://mantlr.com/blog/designing-for-ai-agents-ux-patterns-2026)
- **Micro SaaS for Solo Founders 2026** — OPC community guide. Revenue milestones, infra costs. [Link](https://www.opc.community/blog/micro-saas-for-solo-founders-2026-guide)
- **SaaS Churn Reduction for Solo Founders** — Alex Cloudstar. Churn math, retention levers. [Link](https://www.alexcloudstar.com/blog/saas-churn-reduction-solo-founder-2026/)
- **faster-whisper GitHub README** — Primary source for STT benchmarks. INT8 CPU performance. [Link](https://github.com/SYSTRAN/faster-whisper/blob/master/README.md)
- **Qwen3-1.7B HuggingFace** — Model card, capabilities, license. [Link](https://huggingface.co/Qwen/Qwen3-1.7B)
- **PickGeniusLab Otter vs Fireflies vs Fathom 2026** — Real testing data with accuracy % by condition. [Link](https://pickgeniuslab.com/ai-meeting-assistants-compared-otter-vs-fireflies-vs-fathom-2026/)
- **Fireflies AI Review (itsconvo)** — Bot friction, BIPA lawsuit, privacy analysis. [Link](https://www.itsconvo.com/blog/fireflies-ai-review)
- **Codimite Zoom Bot UX Patterns** — In-meeting assistant design rules. [Link](https://codimite.ai/blog/building-zoom-bots-that-people-dont-hate-ux-patterns-for-in-meeting-assistance/)
- **Indie Hacker Revenue Milestones 2026** — Jake's Insights. $0→$1K→$10K timeline realities. [Link](https://jakeinsight.com/side-income/2026-03-14-indie-hacker-revenue-milestones-1k-to-10k-mrr/)
- **NovVista Indie Developer Guide 2026** — One-person SaaS infra costs, build strategy. [Link](https://novvista.com/the-indie-developers-guide-to-building-a-one-person-saas-in-2026/)
- **Figma Blog: Agentic Tools at Work** — Google Cloud AI UX principles. [Link](https://www.figma.com/blog/how-to-design-agentic-tools-for-work/)

### Dropped
- `usecarly.com` comparison — same feature table as others, less depth
- `radara.net` — thin comparison, repetitive
- `dasroot.net` AutoRound INT4 article — too niche, Qwen3.6-specific
- `thebusinessdive.com` reviews — content marketing, less rigorous than Luminix/PickGeniusLab
- `monolit.sh` subscription models guide — generic, less actionable
- `dodopayments.com` guide — bootstrapping 101, shallow

---

## Gaps

1. **No direct G2/Reddit scrape** — relied on articles citing them. Actual Reddit thread sentiment analysis would be stronger. Next step: scrape r/AiNoteTaker, r/sales, r/productivity directly.
2. **Qwen3-1.7B real meeting summarization quality** — benchmarks exist for general tasks but not meeting-specific. Need to test on actual meeting transcripts.
3. **Competitor churn rates** — no public data. Retention inferred from review patterns and switching stories.
4. **Pricing elasticity** — what users actually pay vs stated pricing. No public revenue-per-user data for any competitor.
5. **faster-whisper v1.1.0 CPU regression** — confirmed on Ryzen 5950X. Unknown if fixed in later patch. Need to test on VPS's specific CPU.
6. **Notion AI Meeting Notes accuracy** — not independently benchmarked in any source found.
