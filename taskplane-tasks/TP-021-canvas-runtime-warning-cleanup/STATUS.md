# TP-021: Canvas Runtime Warning Cleanup — Status

**Current Step:** Step 1: Isolate ref warning source
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-21
**Review Level:** 1
**Review Counter:** 1
**Iteration:** 1
**Size:** S

> **Hydration:** Checkboxes represent meaningful outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it — aim for 2-5 outcome-level items per step, not exhaustive implementation scripts.

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required files and paths exist
- [x] TP-020 `.DONE` exists and warning evidence reviewed
- [x] Current warning reproduced or existing TP-020 console artifact used as baseline

---

### Step 1: Isolate ref warning source
**Status:** 🟨 In Progress

- [ ] TP-020 smoke artifact and current canvas smoke reproduction/component stack reviewed for isolation evidence
- [ ] `CanvasInspector.tsx`, `button.tsx`, and `collapsible.tsx` inspected to map stack to exact source composition
- [ ] Other `CollapsibleTrigger` usages checked to validate whether warning is canvas-specific `render={<Button />}`
- [ ] Exact component composition that triggers `CollapsibleTrigger`/`Button` ref warning identified
- [ ] Cause classified as missing `forwardRef`, invalid `asChild` child, or wrapper prop/ref mismatch
- [ ] Minimal fix planned without changing visible canvas behavior, console filtering, or accessible button semantics
- [ ] Targeted canvas tests run

---

### Step 2: Apply minimal fix
**Status:** ⬜ Not Started

- [ ] Ref-safe component or usage change implemented
- [ ] Accessible names, keyboard behavior, and button semantics preserved
- [ ] Broad UI rewrites and shadcn preset churn avoided
- [ ] Targeted canvas tests passing

---

### Step 3: Testing & Verification
**Status:** ⬜ Not Started

- [ ] FULL web test suite passing
- [ ] Canvas browser smoke passing
- [ ] Smoke console artifact has no React ref warning, no maximum update depth error, and no page errors
- [ ] Web build passing

---

### Step 4: Documentation & Delivery
**Status:** ⬜ Not Started

- [ ] Discoveries logged in `STATUS.md`
- [ ] TP-020 warning gap referenced as resolved
- [ ] Launch/verification commands documented in final status

---

## Reviews

| ID | Step | Type | Result | Notes |
|----|------|------|--------|-------|
| R001 | Step 1 | plan | REQUEST CHANGES | Add concrete isolation/reproduction/component-stack tracing plan before implementation. |

---

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-21 | Task created | Follow-up from TP-020 remaining gap: browser smoke JSON captured non-blocking React ref warning from `CollapsibleTrigger`/`Button`. |

---

## Execution Log

| Time | Event | Notes |
|------|-------|-------|
| 2026-05-21 | Task staged | Ready for `/orch taskplane-tasks/TP-021-canvas-runtime-warning-cleanup/PROMPT.md`. |
| 2026-05-21 17:47 | Task started | Runtime V2 lane-runner execution |
| 2026-05-21 17:47 | Step 0 started | Preflight |
| 2026-05-21 | Step 0 complete | Required files present; TP-020 .DONE and smoke JSON warning baseline reviewed. |

---

## Blockers

_None yet._

---

## Notes

- Primary verification command: `cd apps/web && npm run test:canvas:e2e`.
- Use `CANVAS_E2E_PORT=<free-port>` if default port is occupied.
| 2026-05-21 17:52 | Review R001 | plan Step 1: UNKNOWN |
