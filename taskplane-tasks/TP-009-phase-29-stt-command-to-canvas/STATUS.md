# TP-009: Phase 29 STT Command to Canvas — Status

**Current Step:** Step 1: Design command-to-canvas job flow
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-19
**Review Level:** 2
**Review Counter:** 0
**Iteration:** 1
**Size:** M

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required docs/task files exist
- [x] Existing command router/job/artifact/outbox/canvas flow understood
- [x] Prior canvas generation/conversion behavior understood

---

### Step 1: Design command-to-canvas job flow
**Status:** 🟨 In Progress

- [ ] Typed command and transcript-derived command flows located
- [ ] Canvas/diagram intent detection and false-positive boundaries defined
- [ ] Canvas artifact job lifecycle and degraded/provider behavior defined
- [ ] Risks/approach recorded in this STATUS.md
- [ ] Targeted baseline tests run before changes

---

### Step 2: Implement routing and job creation
**Status:** ⬜ Not Started

- [ ] Typed commands can create canvas artifact jobs
- [ ] Transcript-derived commands route to canvas jobs where supported
- [ ] Job uses bounded meeting context
- [ ] Provider/degraded failures are recoverable and stored honestly

---

### Step 3: Implement UI states and open completed canvas
**Status:** ⬜ Not Started

- [ ] Frontend shows queued/processing/ready/failed states
- [ ] Completed canvas artifact opens directly in Khanect Canvas
- [ ] Failed canvas/artifact jobs surface in activity and canvas UI
- [ ] Existing artifact/canvas flows remain intact

---

### Step 4: Testing and QA
**Status:** ⬜ Not Started

- [ ] FULL web test suite passing: `npm run test` from `apps/web`
- [ ] Web build passing: `npm run build` from `apps/web`
- [ ] Backend check passing: `python manage.py check` from `apps/api`
- [ ] Targeted backend tests run if backend code changed
- [ ] QA validates typed command, transcript intent if feasible, state transitions, completed open, failed surfacing
- [ ] Evidence saved under `.planning/phases/29-stt-command-to-canvas/artifacts/`

---

### Step 5: Documentation and delivery
**Status:** ⬜ Not Started

- [ ] `29-VERIFICATION.md` created
- [ ] `REQUIREMENTS.md` updated only for verified requirements
- [ ] `ROADMAP.md` updated only if Phase 29 verified
- [ ] `STATE.md` current/next phase updated
- [ ] `.DONE` only after all complete

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

- Phase 29 starts after TP-008 Phase 28 completion. Canvas can already render manual, Mermaid, AI scene, images, and library items.
- Preflight: typed commands use `request_meeting_command` -> `process_meeting_command` -> `classify_command`; artifact commands create `GeneratedArtifact` + `request_artifact`; `generate_artifact` emits `artifact.queued/ready/failed`; meeting snapshots include commands/jobs/artifacts/events.
- Preflight: existing canvas supports durable `CanvasScene`, artifact linkage via serializer `canvas_scene`, Mermaid and AI scene safe converters, and ArtifactPanel can open attached canvas scenes or Mermaid artifacts in canvas.

| 2026-05-19 11:21 | Task started | Runtime V2 lane-runner execution |
| 2026-05-19 11:21 | Step 0 started | Preflight |