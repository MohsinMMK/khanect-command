# R005 Code Review — Step 2

Verdict: CHANGES REQUESTED

## Findings

### P1 — vendored `tunnel-rat` freezes tunneled UI after first render

- Files: `apps/web/vite.config.ts:14`, `apps/web/src/vendor/tunnel-rat.tsx:19-30`, `apps/web/src/canvas/CanvasEngineHost.tsx:395-397`
- Issue: Vite aliases every `tunnel-rat` import to local shim. Shim mounts `children` once and intentionally ignores child updates. Upstream tunnel-rat updates when `children` or `version` changes. Excalidraw tunnels are not static: `MainMenu` tunneled child includes `open={appState.openMenu === "canvas"}` and other app-state-driven props. With this shim, `Out` keeps initial React element forever, so menu/sidebar/dialog tunneled UI can become stale or nonfunctional after state changes.
- Impact: Browser smoke proves canvas reaches `ready`, but Excalidraw tunneled controls can silently break. This is risky global dependency monkeypatch, not narrow recovery. Khanect toolbar may still draw, but default menu/sidebar/dialog behavior no longer matches Excalidraw contract.
- Fix: Remove global `tunnel-rat` alias or implement compatibility-preserving shim. Prefer supported Excalidraw fallbacks/children to suppress problematic chrome. If shim remains, add interaction test/browser proof that Board menu/sidebar/dialog tunneled UI opens/closes after state changes, not just initial ready.

### P2 — review ledger misrecords R003 verdict

- Files: `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/STATUS.md:83-88`, `.reviews/R003-plan-step2.md:1-3`
- Issue: STATUS records R003 as `APPROVE`, but review file verdict is `REQUEST_CHANGES`.
- Impact: Task audit trail says Step 2 plan approved when artifact says changes requested.
- Fix: Update ledger to actual verdict or replace R003 with corrected approval review.

## Checks run

- `git diff --check 9972381d2f99435a54b1803bc972cdb3defe08f4..HEAD` — pass
- `cd apps/web && npm run test -- src/canvas/CanvasEngineHost.test.tsx` — pass, 9 tests
- `cd apps/web && npm run build` — pass
