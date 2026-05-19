# Phase 28 Context: Icons and Shape Libraries

**Milestone:** v1.3 Khanect Canvas  
**Depends on:** Phase 27 Images in Canvas  
**Requirements:** LIBR-01, LIBR-02, DIAG-05  
**Status:** ready for implementation

## Goal

Add Khanect technical icon/shape libraries so users and AI-generated scenes can place common architecture/workflow symbols safely with fallback behavior.

## Prior Phase Guarantees

- Phase 24 manual drawing tools are verified.
- Phase 25 Mermaid objects coexist with manual objects.
- Phase 26 AI scene objects coexist with Mermaid/manual objects.
- Phase 27 images persist and export with scene files.

## Requirements Covered

- **LIBR-01:** User can add icons and shapes from Khanect technical libraries.
- **LIBR-02:** AI can request library icons by semantic name with safe fallback when missing.
- **DIAG-05:** User can use shape/icon libraries for architecture and workflow diagrams.

## Success Criteria

1. User can search/select/insert technical icons/shapes.
2. Libraries include users, client, API, database, queue, cache, worker, AI model, search, storage, server/cloud.
3. AI scene schema can request icons by semantic name.
4. Missing icons fall back safely.
5. Inserted icons persist and export with scene.
6. Manual/Mermaid/AI/image regressions stay green.

## Boundaries

- Do not implement STT command routing; Phase 29.
- Do not implement evidence links/regeneration; Phase 30.
- Do not implement smart auto-layout/connectors beyond library placement; Phase 31.
- Do not implement full export/docs; Phase 33.
- No VPS/DNS/proxy/firewall/Caddy/Compose changes.
