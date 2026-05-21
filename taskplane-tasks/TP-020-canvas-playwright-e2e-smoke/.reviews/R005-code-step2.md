# R005 Code Review — Step 2

Verdict: REVISE

## Findings

1. `apps/web/e2e/canvas-smoke.mjs:183` waits for board menu as role `region`, but UI renders `<aside aria-label="Canvas board menu">` in `KhanectCanvasWorkspace.tsx:514`. Native role is `complementary`, not `region`. Smoke will fail after clicking Board menu. Fix: use `page.getByLabel('Canvas board menu')`, locator `#canvas-board-menu`, or `getByRole('complementary', { name: 'Canvas board menu' })`.

2. `apps/web/e2e/canvas-smoke.mjs:197` clicks `page.getByRole('button', { name: 'Add sticky note' })` while Review panel remains open. UI has toolbar sticky button (`CanvasToolbar.tsx:142`) and Review panel sticky button (`KhanectCanvasWorkspace.tsx:636`) with same accessible name. Playwright strict click likely fails with multiple matches. Fix: scope to intended visible path, e.g. toolbar locator/toolbar role, or close board menu before clicking toolbar sticky.

## Notes

- API mocks, artifact paths, ready-status check, crash-text absence, console/page error capture, screenshot/JSON writing match Step 2 plan.
- Did not run smoke: `apps/web/node_modules` missing locally.
