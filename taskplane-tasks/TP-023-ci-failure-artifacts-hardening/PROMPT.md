# Task: TP-023 - CI Failure Artifacts Hardening

## Review Level: 1 (Plan Only)

**Rationale:** Small workflow-only change with low runtime blast radius. Plan review should verify artifact policy, failure-only behavior, and avoidance of secrets/deploy behavior before implementation.

---

## Canonical Task Folder

```
taskplane-tasks/TP-023-ci-failure-artifacts-hardening/
├── PROMPT.md   ← This file (immutable above --- divider)
├── STATUS.md   ← Execution state (worker updates this)
├── .reviews/   ← Reviewer output (created by the orchestrator runtime)
└── .DONE       ← Created when complete
```

---

## Mission

Harden the web canvas smoke GitHub Actions workflow so CI failures preserve useful diagnostic artifacts without making successful runs noisy or slow.

Focus on the existing TP-022 workflow. Add failure-only artifact upload for canvas smoke outputs and any lightweight logs/screenshots the existing smoke command already produces or can safely produce.

---

## Dependencies

- **Task:** TP-022 (Canvas Smoke CI Gate merged and pushed)

---

## Context to Read First

**Tier 1 (must read):**
- `.github/workflows/web-canvas-smoke.yml`
- `apps/web/e2e/canvas-smoke.mjs`
- `apps/web/package.json`

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`
- `taskplane-tasks/TP-020-canvas-playwright-e2e-smoke/STATUS.md`
- `taskplane-tasks/TP-022-canvas-smoke-ci-gate/STATUS.md`

**Tier 3 (load only if needed):**
- `AGENTS.md` — project conventions if workflow policy is unclear

---

## Environment

- Repo root: project root
- Web app: `apps/web`
- Package manager: npm with `apps/web/package-lock.json`
- CI platform: GitHub Actions

---

## File Scope

Expected files:
- `.github/workflows/web-canvas-smoke.yml`
- `apps/web/e2e/canvas-smoke.mjs` (only if artifact files are missing or not deterministic)
- `apps/web/package.json` (only if a script convenience is truly needed)
- `taskplane-tasks/TP-023-ci-failure-artifacts-hardening/STATUS.md`

Do not modify unrelated app behavior.

---

## Steps

### Step 0: Preflight

- [ ] Confirm working tree status at task start
- [ ] Inspect existing workflow and canvas smoke output behavior
- [ ] Identify current artifacts/logs/screenshots produced by `npm run test:canvas:e2e`

**Artifacts:**
- Update `STATUS.md` with findings

### Step 1: Plan artifact strategy

- [ ] Decide exact artifact paths to upload
- [ ] Ensure upload happens only on failure using `if: failure()` or equivalent
- [ ] Choose retention period appropriate for diagnostics, not long-term storage
- [ ] Avoid uploading secrets, environment files, node_modules, browser binaries, or large build outputs
- [ ] Request plan review before implementation

**Artifacts:**
- `.github/workflows/web-canvas-smoke.yml` plan notes in `STATUS.md`

### Step 2: Implement workflow hardening

- [ ] Add GitHub Actions artifact upload step for failure diagnostics
- [ ] Keep existing TP-022 command sequence intact: tests → canvas smoke → build
- [ ] Use maintained official actions where possible
- [ ] If smoke script needs output path support, implement minimal deterministic output under a clearly named ignored/temp directory
- [ ] Keep successful CI output clean

**Artifacts:**
- `.github/workflows/web-canvas-smoke.yml`
- `apps/web/e2e/canvas-smoke.mjs` only if necessary

### Step 3: Verification

- [ ] Run `cd apps/web && npm run test`
- [ ] Run `cd apps/web && npm run test:canvas:e2e`
- [ ] Run `cd apps/web && npm run build`
- [ ] Run `git diff --check`
- [ ] Inspect workflow YAML for valid indentation and failure-only artifact condition

**Artifacts:**
- Verification notes in `STATUS.md`

### Step 4: Delivery

- [ ] Document changed artifact behavior in `STATUS.md`
- [ ] Record exact artifact name/path and retention period
- [ ] Summarize verification evidence
- [ ] Create `.DONE` only after all completion criteria pass

---

## Completion Criteria

- [ ] Web canvas smoke workflow uploads useful diagnostics only when CI fails
- [ ] Artifact paths are deterministic and exclude secrets, dependencies, and browser binaries
- [ ] Existing CI gate command sequence remains intact
- [ ] Local web tests, canvas smoke, build, and `git diff --check` pass
- [ ] Task status documents artifact name/path, retention, and verification evidence

---

## Git Commit Convention

Use focused commits such as:
- `ci(TP-023): upload canvas smoke failure artifacts`
- `test(TP-023): verify canvas ci artifact hardening`
- `chore(TP-023): task complete`

---

## Do NOT

- Do not push to remote
- Do not add deploy or release steps
- Do not upload `.env*`, secrets, `node_modules`, Playwright browser cache, or build bundles as artifacts
- Do not weaken existing CI checks
- Do not change production canvas behavior unless required for deterministic diagnostic output

---

## Amendments (Added During Execution)

_Reviewers or workers may append clarifications below this line. Do not edit the immutable task contract above._
