# Task: TP-020 - Canvas Playwright E2E Smoke

**Created:** 2026-05-21
**Size:** M

## Review Level: 3 (Full)

**Assessment:** Adds committed browser/e2e smoke coverage and dependency/script wiring. Browser tests can be flaky if poorly designed, so full review is required.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 2, Security: 0, Reversibility: 1

## Mission

Split from failed TP-017: add production-level Playwright/browser smoke for Khanect Canvas only, proving the actual browser UI is ready and usable.

## Dependencies

- **Task:** TP-019 (Canvas workspace integration tests complete.)

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/STATUS.md`
- `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/artifacts/step5-browser-qa-results.json`
- `apps/web/src/canvas/KhanectCanvasWorkspace.tsx`
- `apps/web/package.json`
- `apps/web/vite.config.ts`
- `infra/docker/compose.local.yml`

## Environment

- **Workspace:** `apps/web`
- **Browser QA:** committed script/test must be runnable locally.
- **Services:** Prefer local Vite server with mocked auth/API for determinism. Avoid real credential dependence if possible.

## File Scope

- `apps/web/e2e/**/*` or `apps/web/tests/**/*`
- `apps/web/scripts/**/*` if project script convention fits better
- `apps/web/package.json`
- `apps/web/package-lock.json`
- `apps/web/vite.config.ts` only if needed for browser test support
- `taskplane-tasks/TP-020-canvas-playwright-e2e-smoke/*`

## Required Browser Assertions

The smoke must assert in browser:
- Canvas status is ready (`data-canvas-status="ready"` or equivalent reliable selector).
- No `Whiteboard engine paused` or `Canvas unavailable` text.
- No maximum update depth console error.
- At least one object creation path succeeds through user-visible UI. Use a documented smoke hook only if visible UI is not feasible, and record the reason in `STATUS.md`.
- Board menu opens and Library/Templates/Review sections are reachable.
- Inspector is collapsed by default.
- Screenshot and JSON result artifact are emitted.

## Steps

### Step 0: Baseline browser proof review
- [ ] Read TP-016 browser artifacts and current package scripts.
- [ ] Decide whether to use Playwright test runner or a Node script with Playwright.
- [ ] Run current local browser smoke manually if available.
- [ ] Record baseline/prerequisites in `STATUS.md`.

### Step 1: Plan deterministic E2E smoke

**Plan-review checkpoint**

- [ ] Define mocked auth/API strategy or explicit dev-server prerequisite.
- [ ] Define server lifecycle: start/stop Vite or use existing server.
- [ ] Define artifact output paths and CI-friendly behavior.
- [ ] Define dependency choice: add Playwright devDependency only if needed.
- [ ] Define selectors/assertions and flake controls. Object creation should use visible UI unless the plan explicitly justifies a smoke hook fallback.
- [ ] Record plan/risks.

### Step 2: Implement browser smoke
- [ ] Add committed Playwright smoke script/test.
- [ ] Add npm script such as `test:canvas:e2e`.
- [ ] Mock auth/session/API deterministically or document prerequisites in script help.
- [ ] Implement required assertions.
- [ ] Save screenshot + JSON artifact.

### Step 3: Verify browser smoke and full quality gates
- [ ] Run browser/e2e smoke script.
- [ ] Run targeted canvas tests from TP-018/TP-019 scripts if available; otherwise use `npm run test -- src/canvas/CanvasEngineHost.test.tsx src/canvas/KhanectCanvasWorkspace.test.tsx`.
- [ ] Run full web tests.
- [ ] Run web build.
- [ ] Run `git diff --check`.
- [ ] Record output/artifact paths in `STATUS.md`.

### Step 4: Final evidence review and delivery

**Code review checkpoint**

- [ ] Request a supported `code` review covering implementation plus browser/test evidence. Do not request unsupported `type=test` review.
- [ ] Confirm browser artifacts show ready usable canvas.
- [ ] Confirm no secret/credential dependency or committed browser binaries.
- [ ] Confirm npm script docs enough for future CI/local use.
- [ ] Record remaining gaps, if any.
- [ ] Create `.DONE` only after passing.

## Completion Criteria

- [ ] Committed browser/e2e smoke exists and passes.
- [ ] Browser proof covers ready status, no crash text, object creation, board menu, inspector collapsed.
- [ ] Screenshots and JSON artifacts captured during task.
- [ ] Full tests/build/diff-check pass.
- [ ] Review agents complete plan and code/evidence reviews.

## Do NOT

- Do not use temp-only Playwright installs for committed scripts.
- Do not commit browser binaries or screenshots outside task artifacts.
- Do not depend on real user credentials unless unavoidable and documented.
- Do not make deploy/infra changes.

---

## Amendments
