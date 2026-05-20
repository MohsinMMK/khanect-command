# R008 Code Review — Step 4

Verdict: REQUEST CHANGES

## Findings

### P2 — Inspector stays expanded after selection clears

`CanvasInspector` only auto-opens on selection, never auto-collapses when selection becomes empty (`apps/web/src/canvas/CanvasInspector.tsx:112-114`). Flow: select object -> inspector expands to `lg:w-80`; click empty canvas/deselect -> `hasSelection` false but `open` remains true, so wide board-context inspector keeps occupying canvas. This misses Step 4 target/completion criterion: no-selection inspector collapsed/minimal and canvas remains hero.

Fix: collapse on transition to no selection, or track user-pinned/manual open state separately so clearing selection returns default compact rail.

## Notes

- Visual polish mostly moves inspector from dark dashboard chrome to light whiteboard panel.
- Evidence/review callbacks remain wired.
- Tests not run by reviewer.
