# Phase 23.2 — Review Before Meeting Workbench

## Phase 1 review
Phase 1 fixed the strongest “not a web app” issue by adding a persistent shadcn sidebar, topbar, breadcrumb, and page-like sections. Remaining friction was inside Meetings: the selected meeting still rendered as a stack/grid of unrelated panels.

## UX gap
Meeting page needed a recognizable workbench:
1. Capture meeting text.
2. Understand meeting memory and live state.
3. Act by running commands and producing outputs.

## Phase 2 decision
Refactor `MeetingDashboard` only, preserving current API and tests. Use existing shadcn components: Card, Badge, Button, Progress, Alert, Tabs, ScrollArea, Separator.

## Implemented direction
- Header becomes “Meeting workbench”.
- Add simple progress/stat strip.
- Three-column flow:
  - Capture: transcript entry and timeline.
  - Understand: tabs for Memory / Activity / Jobs.
  - Act: Commands and Outputs.

## Non-goals
- No backend change.
- No routing change yet.
- No visual browser automation because agent_browser missing from PATH.
