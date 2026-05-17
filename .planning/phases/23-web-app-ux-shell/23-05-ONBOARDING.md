# Phase 23.5 — First-Run Onboarding

## Review
Navigation now feels more like a web app. Remaining friction: first-time users still need to invent meeting content and understand what to do after creating/selecting a meeting.

## Goal
Make the first useful action obvious:
1. Create/select meeting.
2. Paste transcript.
3. Run summary.
4. Generate output.

## Implementation plan
- Add clear “what happens next” copy in meeting list.
- Add sample transcript action in TranscriptPanel so user can immediately test product.
- Add visible next-step helper in MeetingDashboard depending on current state.
- Keep no backend changes.

## shadcn components
Use existing shadcn components:
- Alert
- Button
- Card
- Empty
- Field
- Badge
