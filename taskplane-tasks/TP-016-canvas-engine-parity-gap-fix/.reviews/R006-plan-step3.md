# R006 Plan Review — Step 3: Verify drawing and parity interactions

Verdict: REQUEST_CHANGES

## Findings

### P1 — Step 3 plan is only checklist, not executable verification plan

- File: `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/STATUS.md`
- Issue: Step 3 says Playwright/drawing/menu/inspector/screenshot, but gives no URL, setup command, script path, selectors, wait criteria, console-failure filters, or artifact filenames.
- Impact: Worker can produce weak screenshot while missing max-depth relapse, stale controls, or unusable drawing.
- Fix: Record concrete Playwright plan before running: local server target, browser auth/session assumptions, status selector (`data-canvas-status="ready"`), forbidden body text, forbidden console patterns, exact artifact paths for screenshot/body/console/interaction log.

### P1 — Unresolved Step 2 code-review risk must be covered before Step 3 evidence can count

- Files: `.reviews/R005-code-step2.md`, `STATUS.md`, `apps/web/src/vendor/tunnel-rat.tsx`, `apps/web/vite.config.ts`
- Issue: R005 file verdict is `CHANGES REQUESTED`, but STATUS records R005 as `APPROVE` and marks Step 2 complete. R005 P1 flags global `tunnel-rat` alias freezing tunneled UI after first render.
- Impact: Step 3 board/menu/parity checks are exactly where stale tunneled UI may fail. Proceeding without resolving/explicitly testing this invalidates Step 3.
- Fix: Correct review ledger and either resolve R005 P1 or add Step 3 browser proof that tunneled UI stays functional after state changes. Include open/close/reopen checks, not one initial render.

### P2 — Basic creation path must be specified, not left ambiguous

- File: `STATUS.md`
- Issue: Plan does not state whether creation uses toolbar click, keyboard shortcut, Excalidraw API smoke hook, or existing UI command.
- Impact: Programmatic insertion could prove scene mutation but not user drawing usability; toolbar path could be flaky without selectors.
- Fix: Prefer user path: select rectangle/ellipse/text from Khanect toolbar, drag on canvas, then assert scene element count or visible element change. If programmatic fallback used, record why and keep as supplemental, not replacement for UI creation.

### P2 — Board menu parity checks need named sections and assertions

- File: `STATUS.md`
- Issue: “Board menu sections verified reachable” lacks target sections/assertions.
- Impact: Menu could open but library/template/review areas remain inaccessible.
- Fix: Plan assertions for board menu open, library/templates/review sections reachable, close/reopen still works, no paused/unavailable text after menu interactions.

### P3 — Inspector/minimap/parity screenshot criteria missing

- File: `STATUS.md`
- Issue: Plan says inspector collapsed by default and screenshot captured, but no visual criteria.
- Impact: Screenshot may not demonstrate TP-015 shell parity.
- Fix: Define screenshot must show ready canvas, bottom toolbar, board menu path exercised or returned closed, inspector collapsed/default non-dominant, minimap/navigation visible if expected.

## What looks good

- Step 3 checklist matches PROMPT required outcomes.
- Status already names key smoke goals: no recovery content, creation path, Board menu, collapsed inspector, screenshot.
- Step 2 artifacts suggest engine can reach `ready`; Step 3 can focus on interaction depth if plan tightened.

## Required plan updates

- Add executable Playwright verification plan with commands/selectors/artifact paths.
- Fix R005/STATUS review-ledger contradiction before claiming Step 2 approved.
- Include explicit regression coverage for `tunnel-rat`/MainMenu stale tunneled UI risk or resolve implementation first.
- Define user-facing creation workflow and pass/fail assertions.
- Define screenshot acceptance criteria tied to TP-015 parity shell.
