# Beta user guide

**Status:** CPU-only beta guide. Public exposure remains approval-gated.

## What beta can do

Khanect captures meeting data, shows current meeting status, searches loaded meeting memory, and queues async work for transcript, summaries, actions, decisions, artifacts, and commands.

This beta runs on CPU-only infrastructure. Expect queued work and visible degraded states. Do not expect GPU speed, paid-API speed, or sub-second voice-agent streaming.

## Safe usage rules

- Use approved private/local access only unless public exposure approval exists.
- Treat beta outputs as assistant drafts; verify decisions, action owners, dates, artifact content, and research before sharing.
- Do not enter secrets, passwords, API keys, private keys, payment data, or regulated data unless project owner has approved data handling.
- Keep meetings small during beta. Long recordings create CPU queue backlog and slower transcript chunks.
- If status shows degraded/down, continue meeting capture only if operator has accepted risk for that demo path.

## Meeting dashboard

Dashboard shows current meeting snapshot:

- Meeting status and provider/job health.
- Transcript segments from stored audio chunks.
- Decisions, action items, and summary when available.
- Artifacts such as Mermaid, chart JSON, and PPTX outline.
- Commands and command status.
- Meeting memory search over loaded snapshot.

Realtime updates may reconnect. After reconnect, dashboard resyncs from server snapshot. If displayed data looks stale, refresh or ask operator to resync/check API status.

## Transcript

Transcript processing stores raw audio first, then sends 5-10 second chunks through CPU STT queues. Under light beta load, chunks should appear near realtime after queue processing. Under CPU load, chunks can lag.

Expected states:

- `queued`: audio accepted; transcript work waiting.
- `running`: worker processing chunk.
- `succeeded`/ready segment: text available.
- `failed`/dead-letter: chunk could not be processed after retries; operator must inspect evidence.

Important limit: transcript is async near-realtime chunks, not sub-second streaming.

## Decisions, actions, and summary

Decisions, action items, and meeting summary are generated or updated asynchronously. Review them before relying on them.

Check:

- Decision title, status, and who decided.
- Action owner, due date, and status.
- Summary key points and open questions.
- Any failed/degraded job messages.

If AI provider is disabled or degraded, summaries/actions may be missing, delayed, or failed. Meeting data should still remain stored.

## Memory search

Use **meeting memory search** to search current loaded snapshot only. It scans:

- transcript segments
- decisions
- action items
- summary
- artifacts
- commands

Search is frontend-only in beta. Older or newly processed server data may appear only after dashboard resync/refresh. If no result appears, try another term, wait for queued jobs, or ask operator to confirm backend snapshot.

## Artifacts

Artifacts are queued and generated asynchronously.

Supported beta artifacts:

- Mermaid diagram: preview source text; copy into Mermaid-compatible docs/tools.
- Chart JSON: preview/download JSON for chart tooling.
- PPTX outline: preview/copy slide outline JSON. Binary PPTX download is not available yet.

Artifact buttons provide preview, copy, and preview download when generated content is ready. If status is not ready or provider job failed, artifact may show no preview. Do not present artifact output as final without review.

## Commands

Commands submit meeting work to async queues. Examples:

- `summarize this meeting`
- `research CPU whisper benchmarks`
- `create chart artifact`

Command status may move `queued -> running -> completed` or `failed`. CPU-only queues can lag. AI summaries and web research may be disabled or degraded until Ollama/SearXNG are approved and validated.

If command fails:

- Read visible error/degraded message.
- Retry only after operator confirms provider/worker health.
- Do not assume missing output means no meeting data exists; capture data may still be stored.

## Degraded states users may see

| State | Meaning | User action |
| --- | --- | --- |
| Transcript delayed | CPU STT queue busy or worker slow | Wait, keep meeting small, ask operator if backlog grows |
| AI unavailable | Ollama disabled/down/degraded | Do not expect summaries/actions from AI until approved mode changes |
| Research unavailable | SearXNG disabled/down/degraded | Do not expect web research; avoid fabricated fallback claims |
| Artifact pending | Artifact job queued/running | Wait for status update |
| Artifact failed | Provider/job failed | Ask operator to collect evidence; do not retry repeatedly |
| Provider degraded/down | Health check failed or circuit opened | Continue only if demo script accepts degraded mode |

## CPU-only limits

Beta target has no GPU. Heavy AI work runs through Celery queues. Operators must not promise:

- GPU latency.
- Paid-API latency.
- Sub-second voice-agent transcription.
- Always-on large local LLM behavior.
- Complete web search coverage.

Correct promise: stored meeting data plus async CPU processing, with honest status when providers are unavailable or delayed.

## Need help

Send operator:

- Meeting title/id if visible.
- Approximate time issue happened.
- Screenshot of status, command, artifact, or transcript error.
- Exact command text, if command failed.
- Whether browser was refreshed or reconnected.

Operators use `docs/operations/beta-user-support.md`, `docs/operations/provider-operating-limits.md`, and `docs/operations/demo-readiness.md` for triage.
