# Plan Review — Step 1: Deterministic E2E smoke

Verdict: **REQUEST CHANGES**

## Blocking issues

1. **Auth/API mock plan too vague and likely broken.** App only renders `KhanectCanvasWorkspace` when `session.authenticated` is true. Plan says mock `/api/*` with “empty deterministic JSON/health responses”; empty `/api/auth/session/` will keep public shell/login, not canvas. Step 2 plan must specify exact mocked responses for at least:
   - `/api/auth/csrf/` -> `{ "csrfToken": "test" }`
   - `/api/health/` -> valid `Health`
   - `/api/auth/session/` -> valid `AuthSession` with `authenticated: true`
   - If active workspace present, also mock meetings/settings. Prefer `active_workspace: null` to avoid extra calls.

2. **Browser-install failure handling insufficient.** Adding `playwright` devDependency does not install browsers. Plan says “clear script failure/help,” but committed runnable smoke should be CI/local friendly. Need explicit strategy: detect missing Chromium and print exact `npx playwright install chromium` (or use system browser env var) without downloading in script or committing binaries.

3. **Assertion plan has ambiguous selectors.** “roles/labels plus `data-canvas-status=ready`” good, but object creation verification via “minimap/object count or sticky text” needs exact expected state. After clicking `Add sticky note`, assert `Canvas minimap overview` changes from `0 objects` to nonzero and/or visible status `Added sticky note.`. Text may exist in input before creation, so sticky text alone is false positive.

## Non-blocking improvements

- Use fixed viewport >= lg breakpoint, else inspector hidden by CSS and collapsed-default assertion can fail.
- Route should be explicit: `/#/canvas`, after mock session resolves, wait for `[data-khanect-canvas-host][data-canvas-status="ready"]`.
- Console filter should fail on `Maximum update depth exceeded` and page errors, but avoid failing on known browser/font noise unless captured in JSON.
- Artifact JSON should include pass/fail, timings, URL, status, object count before/after, console errors, screenshot path.

## Summary

Plan covers right scope and avoids real credentials, but Step 1 not ready until mocked session responses and browser dependency behavior become exact. Fix above before implementation.
