# GSD + pi-subagents Operating Guide

Purpose: help any new LLM session work correctly in this repo when using GSD planning artifacts and pi-subagents execution/review agents together.

## Core Rule

GSD does **not** provide runnable subagents in this Pi setup.

Use:

- **GSD** for planning workflow, state, prompts, phases, milestones, roadmaps, and execution plans.
- **pi-subagents** for actual delegated agents: `scout`, `planner`, `worker`, `reviewer`, `researcher`, `context-builder`, `oracle`, `delegate`.

Do not claim or assume GSD has subagents. If a GSD prompt mentions agents, map that intent to pi-subagents.

## Pi-subagents Artifact Hygiene

- Always provide explicit `output` paths for artifact-producing steps (`context.md`, `plan.md`, `progress.md`, `research.md`) to avoid repo-root writes.
- Prefer `chainDir` for persistent chain runs; for `/run`, relative `output` resolves against `cwd`, so set exact path intentionally.
- Use `.agent-runs/<run-id>/...` for ephemeral run artifacts (gitignored).
- Persist intentionally in `docs/history/...` or `.planning/...` only when artifacts are meant for long-term repo history.

## Repo-Specific State

Primary GSD state file:

- `.planning/STATE.md`

Current resume source should be read from `.planning/STATE.md`, especially:

- `Current Position`
- `Pending Todos`
- `Blockers/Concerns`
- `Session Continuity`

Current known next step at time of writing:

- Milestone: Khanect Canvas v1.3
- Phase: Phase 22 Canvas Shell
- Resume file: `.planning/phases/22-canvas-shell/22-01-PLAN.md`

## How To Decide “What Next?”

1. Read `.planning/STATE.md`.
2. Read resume file listed there.
3. Read any context files referenced by that plan, usually:
   - phase `*-CONTEXT.md`
   - phase `*-RESEARCH.md`
   - `.planning/ROADMAP.md`
   - `.planning/REQUIREMENTS.md`
4. Check git status before writing.
5. If plan is clear and user approved execution, use one pi-subagents `worker` as single writer.
6. After worker completes, run fresh-context pi-subagents reviewers.
7. Parent synthesizes reviewer findings and launches one fix worker if needed.

## Recommended pi-subagents Mapping

| GSD Need | Use pi-subagents Agent |
| --- | --- |
| Map codebase / find files | `scout` or `context-builder` |
| Research external docs/libraries | `researcher` |
| Turn GSD phase/plan into implementation plan | `planner` |
| Execute approved GSD plan | `worker` |
| Review implementation/diff | `reviewer` |
| Check decisions/drift against session context | `oracle` |
| Generic delegated read-only help | `delegate` |

## Execution Pattern

For implementation work:

1. Clarify scope if plan is ambiguous.
2. Define validation contract from GSD plan `must_haves` and `verify` commands.
3. Launch exactly one pi-subagents `worker` for writes.
4. Do not edit same worktree in parent while worker writes.
5. Run validation requested by plan.
6. Launch 2–3 fresh-context `reviewer` agents:
   - correctness/regressions
   - tests/validation
   - simplicity/maintainability
7. Parent decides accepted fixes.
8. Launch one `worker` to apply fixes worth doing now.
9. Parent checks final diff and summarizes.

## Worker Prompt Contract

When handing a GSD plan to `worker`, include:

- plan path
- clarified requirements
- non-goals
- files likely involved
- GSD `must_haves`
- exact validation commands from plan
- expected summary output

Worker should return:

- changed files
- implementation summary
- commands run with exit codes
- validation evidence
- blockers or deviations
- decisions needing approval

## Review Prompt Contract

Fresh-context reviewers should:

- inspect current diff directly
- not rely on worker summary alone
- not edit files unless explicitly asked
- cite file/line evidence
- separate blockers from optional improvements

## Safety Rules

Project constraints from `AGENTS.md` still win:

- CPU-only Hostinger VPS target.
- No GPU/paid latency promises.
- Heavy AI work through Celery.
- Data first. Events second. AI third. UI always honest.
- Do not mutate VPS, DNS, firewall, Caddy, Compose public exposure, or billing/destructive infrastructure without explicit user approval.
- Never print or commit secrets.

## Phase 22 Example

If `.planning/STATE.md` says resume at:

- `.planning/phases/22-canvas-shell/22-01-PLAN.md`

Then next action is:

1. Read `22-01-PLAN.md`.
2. Read referenced context/research files.
3. Launch pi-subagents `worker` to execute 22-01 only.
4. Validate `cd apps/web && npm run build`.
5. Write `.planning/phases/22-canvas-shell/22-01-SUMMARY.md`.
6. Review diff with pi-subagents reviewers.

## Important Reminder

GSD = source of truth for project planning.

pi-subagents = execution/review/research agent runtime.

Never invent `gsd-subagents`.
