# TP-012 Step 1 Design: Review Widgets

## Metadata schema

Review data stays JSON-safe under existing `customData.khanect` and scene-level `khanect.reviewWidgets` keys so existing save/load, layout/tidy, templates, evidence refs, images, Mermaid, and AI scene flows keep compatibility.

### Object-level metadata

`element.customData.khanect.review`:

```ts
type CanvasReviewMetadata = {
  comments?: CanvasReviewComment[];
  annotations?: CanvasReviewAnnotation[];
  votes?: number;
  priority?: "low" | "medium" | "high" | "critical";
  stickyCategory?: "decision" | "risk" | "action" | "theme" | "open_question" | "parking_lot";
  sectionType?: "agenda" | "decisions" | "risks" | "action_items" | "open_questions" | "parking_lot";
  updatedAt?: string;
};
```

Comments and annotations are append-only arrays with deterministic IDs (`comment-<timestamp>`, `annotation-<timestamp>`) and text capped in UI. Votes are integer counters. Priority is selected from fixed enum.

### Scene-level metadata

`scene.khanect.reviewWidgets`:

```ts
type CanvasReviewSceneMetadata = {
  clustering?: {
    updatedAt: string;
    groups: Record<StickyCategory, string[]>;
  };
  sectionWidgets?: Record<SectionWidgetType, string>;
};
```

Element IDs remain source of truth. Scene-level metadata indexes clustering and section widget IDs only.

## UI controls

1. Inspector selected-object section adds:
   - comment text input + Add comment button
   - annotation text input + Add annotation button
   - vote up/down controls
   - priority select
   - visible lists of selected object comments/annotations/vote/priority
2. Canvas overlay Review Widgets panel adds:
   - Add sticky note button/input
   - Cluster stickies button
   - section widget buttons for Agenda, Decisions, Risks, Action Items, Open Questions, Parking Lot
3. Sticky notes render as Excalidraw text-backed rectangle groups with `source: "review_widget"`, `review.kind: "sticky"`, and category metadata. Section widgets render as large editable rectangles with title text.

## Deterministic clustering rules

Local-only classifier inspects sticky text lowercase tokens:

- decision: `decision`, `decided`, `approve`, `approved`, `choose`, `chosen`, `ship`, `go`
- risk: `risk`, `blocker`, `blocked`, `concern`, `issue`, `dependency`, `delay`
- action: `action`, `todo`, `follow up`, `owner`, `next step`, `assign`, `due`
- open_question: `?`, `question`, `ask`, `unknown`, `clarify`, `need to know`
- theme: fallback when no stronger match

Tie-break priority: decision > risk > action > open_question > theme. Results update sticky metadata and scene index with stable category lanes.

## Preservation rules

- Do not overwrite existing `customData.khanect` keys; merge `review` into existing metadata.
- Layout/tidy already clones element records and preserves customData; tests add review regression coverage.
- Template/library/Mermaid/AI insertion appends elements and preserves scene-level `khanect` keys; tests add review preservation coverage.
- Save/load uses existing scene JSON; no backend schema changes required.
- Evidence workflows keep evidenceRefs beside review metadata.
- Clear/delete behave as existing destructive canvas actions; no extra metadata cleanup needed beyond scene serialization.

## Risks

- Excalidraw sticky primitive availability varies by package version, so implementation will use portable rectangle + text elements instead of relying on engine-specific sticky tool.
- Overlay density is high; controls stay compact and testable for Phase 32, with polish deferred.
- Deterministic classifier is intentionally simple and local; no live AI provider required.
