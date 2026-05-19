# Phase 27 Context: Images in Canvas

**Milestone:** v1.3 Khanect Canvas  
**Depends on:** Phase 26 AI Scene Objects  
**Requirements:** MEDI-01, MEDI-02, MEDI-03  
**Status:** ready for implementation

## Goal

Make images first-class canvas elements. Users should be able to upload, paste, or drag/drop images into Khanect Canvas; files must be validated before storage; image elements must persist across refresh and appear in export paths or report honest unsupported cases.

## Prior Phase Guarantees

- Phase 23 stores versioned canvas scenes and artifact metadata.
- Phase 24 manual tools, clear confirmation, persistence, and export smoke are verified.
- Phase 25 Mermaid source/render flow is verified.
- Phase 26 AI scene schema/render/safe failure is verified.

## Requirements Covered

- **MEDI-01:** User can upload, paste, or drag/drop images into the canvas.
- **MEDI-02:** Image files are validated for type, size, and dimensions before storage.
- **MEDI-03:** Canvas images persist across refresh and appear in exports.

## Success Criteria

1. User can upload, paste, or drag/drop images into canvas.
2. Backend or frontend validates file type, size, and dimensions before storage.
3. Image binary metadata is linked to scene elements.
4. Images persist after refresh.
5. PNG/SVG export includes images or clearly reports unsupported cases.
6. Existing manual, Mermaid, and AI scene behavior remains green.

## Boundaries

- Do not implement icon libraries; Phase 28.
- Do not implement STT command routing; Phase 29.
- Do not implement evidence links/regeneration; Phase 30.
- Do not implement full export workflows; Phase 33.
- Do not change public VPS/DNS/proxy/firewall/Caddy/Compose without explicit approval.
