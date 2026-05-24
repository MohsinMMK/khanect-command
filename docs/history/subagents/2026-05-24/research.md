# Research: nicobailon/pi-subagents output paths, chainDir, and artifact locations

## Summary
`pi-subagents` writes chain artifacts to either default temp chain directories or a caller-specified `chainDir`.
For `/chain` and `/parallel`, `output=...` is interpreted under the chain directory; for `/run`, relative paths resolve against `cwd`.
Use explicit `chainDir` and per-run artifact folders to keep `context.md`/`plan.md`/`progress.md` out of repo root.

## Findings
1. **Run output path behavior is mode-dependent.** `output=context.md` writes to chain-local paths for `/chain` and `/parallel`, but resolves relative paths to `cwd` for `/run`. [README - Parameters table](https://github.com/nicobailon/pi-subagents/blob/main/README.md)

2. **`chainDir` is first-class input for chain persistence.** Tool params include `chainDir` with default of temp chain directory, and changelog notes it was added to keep chain artifacts persistent beyond default 24-hour temp cleanup, with relative values resolved to absolute via `path.resolve()`. [README - Parameter reference](https://github.com/nicobailon/pi-subagents/blob/main/README.md) [CHANGELOG - v0.8.1](https://github.com/nicobailon/pi-subagents/blob/main/CHANGELOG.md)

3. **`chain_dir` variable points to chain artifact directory.** README defines `{chain_dir}` as chain artifact directory variable, and documents default chain run dir `<tmpdir>/pi-subagents-<scope>/chain-runs/{runId}/` containing `context.md`, `plan.md`, `progress.md`, etc. Those temp dirs are cleaned on startup after 24 hours. [README - Chain variables + Files/observability](https://github.com/nicobailon/pi-subagents/blob/main/README.md)

4. **Artifact persistence hygiene is explicitly needed.** Extension defaults include debug/session artifacts under session dirs and async artifacts under `.../async-subagent-runs`, and changelog records cleanup and size-management updates to avoid growth. `progress.md` is treated as intentional scratch output and should stay untracked. [README - Files, logs, and observability](https://github.com/nicobailon/pi-subagents/blob/main/README.md) [CHANGELOG - 0.8.4 / 0.22.0](https://github.com/nicobailon/pi-subagents/blob/main/CHANGELOG.md)

5. **Safest repo convention (evidence-based):** pass explicit run-scoped `chainDir` (e.g., `.agent-runs/<timestamp>-<topic>/`) and set step outputs to names only (`context.md`, `plan.md`, `progress.md`). That stores files under chain directory, avoids root writes, and aligns with extension’s own chain/artifact model. Also add `.gitignore` rule for artifact folder; changelog explicitly expects `progress.md` scratch files covered by ignore. [README - chainDir + output + chain dir contents](https://github.com/nicobailon/pi-subagents/blob/main/README.md) [CHANGELOG - 0.22.0](https://github.com/nicobailon/pi-subagents/blob/main/CHANGELOG.md)

## Sources
- Kept: **README.md (nicobailon/pi-subagents)** — primary extension docs for command params, chain variables, output path semantics, artifact directories. https://github.com/nicobailon/pi-subagents/blob/main/README.md
- Kept: **CHANGELOG.md (nicobailon/pi-subagents)** — versioned evidence for `chainDir` intent, cleanup behavior, and artifact policy updates. https://github.com/nicobailon/pi-subagents/blob/main/CHANGELOG.md
- Dropped: **npm registry package page** — duplicates README metadata and snippets; not primary source for docs semantics. https://registry.npmjs.org/pi-subagents
- Dropped: **Other forks / aliases (`weichenw`, `espennilsen`, etc.)** — similar tools, not authoritative for nicobailon repo. https://github.com/weichenw/pi-subagents

## Gaps
- Exact default `chainDir` path string for current release in table form not fully enumerated in fetched CHANGELOG snippets; cited via README’s temp-chain path and cleanup behavior. Next step: inspect `schemas.ts` in repo if you want exact runtime default constants.
- No separate hard limit policy for per-file size in current README. For strict retention strategy, inspect active config and `.gitignore` defaults in your local setup.

## Supervisor coordination
Not needed; no blocking decisions or escalation required.