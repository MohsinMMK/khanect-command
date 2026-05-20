# Code Review — Step 3: Implement modern whiteboard toolbar and navigation polish

**Verdict:** ❌ Not approved

## Findings

### Blocking

1. **Targeted tests fail after Step 3.**
   - Command: `cd apps/web && npm test -- --run src/canvas/KhanectCanvasWorkspace.test.tsx src/canvas/CanvasEngineHost.test.tsx`
   - Result: `Test Files 1 failed | 1 passed (2)`, `Tests 15 failed | 24 passed (39)`.
   - Failures cover library/templates/frames/export/smart-layout/Mermaid/AI flows plus toolbar controls. Step 3 changes accessible toolbar names (`CanvasToolbar.tsx:119`) but tests were not updated, and Step 2 launcher flows still lack test fixes.
   - Fix tests or code paths before approval.

2. **Toolbar overlaps launcher on desktop.**
   - `CanvasToolbar` uses `absolute left-1/2 top-20 ... lg:top-4 z-20` (`CanvasToolbar.tsx:102`).
   - Panel launcher also uses `absolute left-4 top-4 z-20` (`KhanectCanvasWorkspace.tsx:474`).
   - On `lg` both occupy top row with same z-index. Center toolbar width can collide with launcher as labels/panels grow, hiding controls or making click targets ambiguous.
   - Reserve top-left space, move toolbar below launcher, or separate z-index/placement responsively.

3. **Zoom/navigation placeholders still not honestly accessible.**
   - Disabled buttons are named only `−`, `+`, and `Fit soon` (`KhanectCanvasWorkspace.tsx:493-498`).
   - Prompt requires polished placeholders if real zoom cannot be wired; labels need explicit disabled reason. Current accessible names do not explain unavailable zoom/fit behavior.
   - Add `aria-label`/visible hint like `Zoom controls unavailable in this MVP` and avoid vague `Fit soon`.

4. **Status says Step 3 complete while verification failed and prior review history remains false.**
   - `STATUS.md:57-61` marks all Step 3 items done.
   - `STATUS.md:118-120` records R003/R004/R005 as approve, but R003/R004 files say `❌ Not approved`; R005 also says `❌ Not approved`.
   - Status must be truthful: record failed test command/output and correct review outcomes.

### Non-blocking

- `CanvasToolbar.tsx:148-152` puts export actions inside same wide floating island. Usable, but less Excalidraw-like and increases collision risk. Consider compact overflow/menu later.

## Verification

- Ran `git diff 367aaac..HEAD --name-only`.
- Reviewed full diff and changed files.
- Ran targeted web tests above: failed.
