# TP-009: Phase 29 STT Command to Canvas — Status

**Current Step:** Step 5: Documentation and delivery
**Status:** ✅ Complete
**Last Updated:** 2026-05-19
**Review Level:** 2
**Review Counter:** 7
**Iteration:** 2
**Size:** M

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required docs/task files exist
- [x] Existing command router/job/artifact/outbox/canvas flow understood
- [x] Prior canvas generation/conversion behavior understood

---

### Step 1: Design command-to-canvas job flow
**Status:** ✅ Complete

- [x] Typed command and transcript-derived command flows located
- [x] Canvas/diagram intent detection and false-positive boundaries defined
- [x] Canvas artifact job lifecycle and degraded/provider behavior defined
- [x] Risks/approach recorded in this STATUS.md
- [x] Targeted baseline tests run before changes

---

### Step 2: Implement routing and job creation
**Status:** ✅ Complete

- [x] Typed commands can create canvas artifact jobs
- [x] Transcript-derived commands route to canvas jobs where supported
- [x] Job uses bounded meeting context
- [x] Provider/degraded failures are recoverable and stored honestly
- [x] R003: tighten transcript canvas auto-routing to require assistant/request invocation markers and add negative draw/map discussion test

---

### Step 3: Implement UI states and open completed canvas
**Status:** ✅ Complete

- [x] Frontend shows queued/processing/ready/failed states
- [x] Completed canvas artifact opens directly in Khanect Canvas
- [x] Failed canvas/artifact jobs surface in activity and canvas UI
- [x] Existing artifact/canvas flows remain intact

---

### Step 4: Testing and QA
**Status:** ✅ Complete

- [x] FULL web test suite passing: `npm run test` from `apps/web`
- [x] Web build passing: `npm run build` from `apps/web`
- [x] Backend check passing: `python manage.py check` from `apps/api`
- [x] Targeted backend tests run if backend code changed
- [x] QA validates typed command, transcript intent if feasible, state transitions, completed open, failed surfacing
- [x] Evidence saved under `.planning/phases/29-stt-command-to-canvas/artifacts/`

---

### Step 5: Documentation and delivery
**Status:** ✅ Complete

- [x] `29-VERIFICATION.md` created
- [x] `REQUIREMENTS.md` updated only for verified requirements
- [x] `ROADMAP.md` updated only if Phase 29 verified
- [x] `STATE.md` current/next phase updated
- [x] `.DONE` only after all complete

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|
| 1 | Plan | 1 | APPROVE | inline review_step |
| 2 | Plan | 2 | APPROVE | inline review_step |
| 3 | Code | 2 | REVISE | `.reviews/R003-code-step2.md` |
| 4 | Code | 2 | APPROVE | inline review_step |
| 5 | Plan | 3 | APPROVE | inline review_step |
| 6 | Code | 3 | APPROVE | inline review_step |
| 7 | Code | 4 | APPROVE | inline review_step |

---

## Discoveries

- Phase 29 starts after TP-008 Phase 28 completion. Canvas can already render manual, Mermaid, AI scene, images, and library items.
- Preflight: typed commands use `request_meeting_command` -> `process_meeting_command` -> `classify_command`; artifact commands create `GeneratedArtifact` + `request_artifact`; `generate_artifact` emits `artifact.queued/ready/failed`; meeting snapshots include commands/jobs/artifacts/events.
- Preflight: existing canvas supports durable `CanvasScene`, artifact linkage via serializer `canvas_scene`, Mermaid and AI scene safe converters, and ArtifactPanel can open attached canvas scenes or Mermaid artifacts in canvas.
- Step 1 flow location: typed command UI is `CommandPanel` -> `MeetingDashboard.runCommand` -> `POST /api/meetings/{id}/commands/`; backend validates optional `transcript_segment`, persists source, queues `process_meeting_command`. Transcript ingestion currently emits `transcript.segment.created` and summary threshold only; transcript-derived command route must be added around `create_transcript_segment`/STT completion with strict intent gating.
- Step 1 intent boundary: classify explicit canvas verbs (`draw`, `sketch`, `map`, `diagram`, `create/build/make canvas`) plus canvas nouns (`canvas`, `architecture`, `workflow`, `system`, `flow`) as canvas jobs. Keep generic `chart`, `slides`, `pptx`, `research`, `summary`, and standalone conversational words unsupported/non-canvas to avoid accidental destructive or broad actions.
- Step 1 lifecycle: add canvas artifact kind/job using `GeneratedArtifact` status queued -> processing -> ready/failed, include bounded recent transcript context in `JobRun.input`, generate deterministic safe AI-scene JSON locally (no live provider required), create/link `CanvasScene` when ready, emit `artifact.queued/processing/ready/failed` payloads with scene/error details, and keep failures recoverable via failed artifact/job state plus honest UI messages.
- Step 1 risks/approach: avoid broad transcript auto-trigger spam by requiring explicit assistant/command phrasing in STT text; avoid schema drift by reusing current `CanvasScene.scene_json` format and frontend AI-scene converter constraints; avoid provider dependency by deterministic local template first; avoid UI dishonesty by showing artifact/job status and error text rather than optimistic canvas opens.
- Step 1 baseline: backend targeted tests passed with local env `POSTGRES_HOST=localhost CELERY_BROKER_URL=memory:// CELERY_RESULT_BACKEND=cache+memory:// --keepdb` for `test_command_workflow`, `test_canvas_scenes`, `test_meeting_dashboard` (16 tests). Initial backend run failed on unresolved `db`/`redis` host until local env vars set. Frontend targeted baseline passed after `npm ci`: `CommandPanel`, `ArtifactPanel`, `MeetingDashboard`, `KhanectCanvasWorkspace`, `aiSceneToCanvas`, `mermaidToCanvas` (6 files, 55 tests).
- Step 2 typed canvas: `classify_command` now detects explicit draw/map/visualize canvas intent, adds `GeneratedArtifact.Kind.CANVAS`, queues `artifact.canvas` jobs, and targeted command tests cover typed “draw architecture from this discussion”.
- Step 2 transcript route: `create_transcript_segment` now calls strict `is_transcript_canvas_command` and creates one source=`transcript` command for explicit canvas STT text; targeted test verifies explicit “Khanect please draw architecture…” routes while generic architecture discussion does not.
- Step 2 bounded context: canvas artifact jobs store at most 5 recent transcript snippets in `JobRun.input.bounded_context`; deterministic scene generation also embeds bounded source segment IDs in `scene_json.khanect.canvasArtifact`.
- Step 2 recoverability: canvas generation is local deterministic (no live provider required), emits `artifact.processing`, links `CanvasScene` on ready, and uses existing `generate_artifact` failed path to persist artifact `failed`, job failed/dead-letter, error text, and `artifact.failed` event.
- Step 2 targeted verification: backend `test_command_workflow`, `test_canvas_scenes`, `test_meeting_dashboard` passed (18 tests) with local Postgres/memory Celery; `python manage.py check` passed; web `ArtifactPanel` + `CommandPanel` tests passed (2 files, 12 tests).
- R003 suggestion noted: consider adding `canvas_scene_id` to canvas artifact job output; advisory unless needed by later UI.
- R003 fix: transcript auto-routing now only accepts invocation/request markers (`khanect`, `assistant`, `ai`, `please`, `can you`, `let's/lets`); negative test covers “We should draw the architecture diagram later” and targeted command tests pass (8 tests).
- Step 3 UI states: `ArtifactPanel` now labels queued, processing, ready, and failed artifact states; meeting socket resync includes `artifact.queued` and `artifact.processing`; component tests cover queued/processing canvas states.
- Step 3 completed open: ready canvas artifacts with `canvas_scene` show primary `Open completed canvas` action that calls existing canvas scene navigation directly; component test verifies scene ID handoff.
- Step 3 failure surfacing: failed canvas artifacts render destructive alert and no optimistic open action; ActivityFeed includes artifact failure error text. Tests cover both UI paths.
- Step 3 targeted verification: web component/canvas tests passed for `ArtifactPanel`, `MeetingDashboard`, `ActivityFeed`, `KhanectCanvasWorkspace`, `aiSceneToCanvas`, `mermaidToCanvas` (6 files, 55 tests), preserving existing artifact/canvas behavior.

| 2026-05-19 11:21 | Task started | Runtime V2 lane-runner execution |
| 2026-05-19 11:21 | Step 0 started | Preflight |
| 2026-05-19 11:29 | Review R001 | plan Step 1: APPROVE |
| 2026-05-19 11:30 | Review R002 | plan Step 2: APPROVE |
| 2026-05-19 11:37 | Review R003 | code Step 2: REVISE |
| 2026-05-19 11:39 | Review R004 | code Step 2: APPROVE |
| 2026-05-19 11:40 | Review R005 | plan Step 3: APPROVE |
| 2026-05-19 11:45 | Review R006 | code Step 3: APPROVE |
| 2026-05-19 11:48 | Review R007 | code Step 4: APPROVE |

| 2026-05-19 11:49 | Worker iter 1 | done in 1665s, tools: 194 |
| 2026-05-19 11:50 | Worker iter 2 | done in 69s, tools: 17 |
| 2026-05-19 11:50 | Task complete | .DONE created |