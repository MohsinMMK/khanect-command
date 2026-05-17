# Phase 23.6 — New User Flow Component Audit + Guide

## shadcn CLI audit
Commands run in `apps/web`:
- `bunx --bun shadcn@latest info --json`
- `bunx --bun shadcn@latest docs alert dialog sheet drawer hover-card popover command progress checkbox radio-group switch stepper carousel pagination menubar context-menu calendar form input-otp slider`
- `bunx --bun shadcn@latest add drawer checkbox radio-group switch alert-dialog pagination menubar context-menu calendar input-otp slider --dry-run --yes`

## Findings
Current project already has most useful app-flow components:
- Sidebar, Breadcrumb, Tabs, Command, Dialog, Sheet
- Alert, Progress, Card, Empty, Table
- Field, Select, ToggleGroup, Popover, HoverCard, Tooltip, Sonner

Potential future components from dry-run:
- Drawer: mobile-friendly onboarding panels.
- Checkbox/Radio/Switch: preferences and setup choices.
- AlertDialog: destructive confirmations.
- Calendar: future calendar import/scheduling.
- Pagination: long meeting/history lists.

Not installed now because dry-run showed `dropdown-menu.tsx` overwrite. Need explicit approval before overwrite.

## Implemented now
Used already-installed shadcn `Sheet` to add a persistent new-user guide:
- Topbar Guide button.
- Dashboard “Open new-user guide” action.
- Command palette action for guide.
- Guide shows 4-step workflow:
  1. Create team space.
  2. Create meeting.
  3. Add transcript.
  4. Run summary.

## Outcome
New user gets an always-available product path instead of guessing where to start.
