# Phase 31 Context: Smart Layout and Connectors

**Milestone:** v1.3 Khanect Canvas  
**Depends on:** Phase 30 Transcript Evidence Links  
**Requirements:** DIAG-01, DIAG-02, DIAG-03, DIAG-04, DIAG-05  
**Status:** ready for implementation

## Goal

Generated diagrams should be easy to clean up and edit without breaking relationships. Users need smart auto-layout, tidy/spacing improvements, connector attachment behavior, and starter templates for common diagram types.

## Prior Phase Guarantees

- Canvas supports editable manual, Mermaid, AI scene, image, icon/library, command-generated, and evidence-linked objects.
- Generated objects can carry evidence refs and selected-object regeneration can use linked context.
- Shape/icon libraries exist for architecture and workflow diagrams.
- Existing Phase 29/30 generated canvas artifact flow opens editable scenes and shows failures honestly.

## Requirements Covered

- **DIAG-01:** User can run smart auto-layout on AI-generated diagrams.
- **DIAG-02:** User can tidy a diagram without deleting content.
- **DIAG-03:** Connectors attach to shapes and remain attached when shapes move.
- **DIAG-04:** User can choose templates such as architecture, flowchart, swimlane, roadmap, decision tree, and action board.
- **DIAG-05:** User can use shape/icon libraries for architecture and workflow diagrams; regression coverage only, already implemented in Phase 28.

## Success Criteria

1. User can run auto-layout for left-to-right and top-down diagrams.
2. Tidy command improves spacing/alignment without deleting content.
3. Connectors attach to shapes and stay attached when shapes move.
4. Templates exist for architecture, flowchart, swimlane, roadmap, decision tree, and action board.
5. Manual edits are preserved where possible.
6. Evidence refs/custom metadata survive layout/tidy/template operations.
7. Existing canvas artifact, evidence, image, library, Mermaid, and manual canvas behavior remains green.

## Boundaries

- Use deterministic/local layout/template behavior; do not require live external provider.
- Do not implement comments/stickies/voting/review widgets; Phase 32.
- Do not implement export/docs deliverables; Phase 33.
- Preserve existing scene schema compatibility.
- Do not delete user content during tidy/layout.
- No VPS/DNS/proxy/firewall/Caddy/Compose changes.
