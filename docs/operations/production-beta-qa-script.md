# Production Beta QA Script

Use this repeatable script against `https://command.khanect.com/` after each production beta deployment or UI/API acceptance pass.

## Public Checks

1. Open `https://command.khanect.com/` and confirm the app loads over HTTPS.
2. Confirm `https://command.khanect.com/api/health/` returns HTTP 200.
3. Confirm `https://command.khanect.com/api/status/` returns HTTP 403 publicly.
4. Log in with a beta/QA account.
5. Confirm workspace selection loads and no cross-workspace data is visible.

## Meeting Workbench

1. Create a QA meeting with a timestamped title.
2. Add a manual transcript segment describing one decision, one risk, and one follow-up.
3. Refresh the page and confirm the meeting, transcript, and snapshot state persist.
4. Confirm manual transcript entry remains usable even when audio/STT provider status is degraded or unknown.

## Agent War Room

1. Start a `war_room` workflow with a prompt tied to the transcript.
2. Confirm agent lanes render for researcher, skeptic, strategist, artifact builder, memory curator, and operator behavior.
3. Confirm workflow detail survives page refresh through REST snapshot fields: `workflow_runs`, `agent_activity`, `tool_calls`, `approval_requests`, `memory_proposals`, and `simulation_outputs`.
4. Reject one approval request with a reason and confirm rejected approval does not execute the proposed durable action.
5. Confirm memory proposals stay pending/rejected unless explicitly approved.

## Artifacts And Fallbacks

1. Generate or inspect an artifact from the meeting.
2. Confirm preview/copy/download actions match artifact availability.
3. Confirm no raw server file paths are exposed in the browser.
4. Confirm failed or degraded jobs show honest status instead of success copy.

## Responsive Pass

1. Repeat the workbench and War Room visibility check at a mobile viewport.
2. Confirm primary actions remain reachable and text does not overlap.
3. Confirm approval cards and memory proposal cards are usable without horizontal scrolling.

## Evidence To Record

- Git commit hash and deployment time.
- Public HTTP status checks.
- Release-gate output.
- Private `/api/status/` readiness summary.
- Dead-letter count and top dead-letter job types.
- Unpublished outbox count and top event types.
- QA meeting title and workflow run status.
