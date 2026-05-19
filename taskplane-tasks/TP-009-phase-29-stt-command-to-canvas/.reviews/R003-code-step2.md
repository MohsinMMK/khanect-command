## Code Review: Step 2: Implement routing and job creation

### Verdict: REVISE

### Summary
Routing/job creation mostly works: typed canvas commands create canvas artifacts, jobs include bounded context, generation links CanvasScene, failed path persists artifact/job errors. Blocking gap: transcript auto-routing not strict enough and can create canvas jobs from ordinary meeting discussion. Quality checks run: `cd apps/api && python manage.py check` passed; `cd apps/web && npm run build` passed.

### Issues Found
1. **[apps/api/core/commands.py:45] [important]** — Transcript command marker list includes same generic verbs required by `_is_canvas_intent` (`draw`, `sketch`, `map`, `visualize`). This means ordinary STT like “we should draw the architecture diagram later” routes to `request_meeting_command` in `create_transcript_segment`, despite Step 1 boundary requiring explicit assistant/command phrasing to avoid transcript spam. Fix: require invocation/request markers for transcript route (`khanect`, `assistant`, `ai`, `please`, `can you`, `let's/lets`) or otherwise distinguish imperative assistant-directed commands; add negative test for non-invoked discussion using draw/map/diagram wording.

### Pattern Violations
- None found.

### Test Gaps
- Missing negative transcript test for canvas-like discussion containing action verbs, e.g. “we should draw/map the architecture diagram,” which currently auto-routes.

### Suggestions
- Consider including `canvas_scene_id` in `succeed_job(... output=...)` for canvas artifacts so job output mirrors ready event/content payload.
