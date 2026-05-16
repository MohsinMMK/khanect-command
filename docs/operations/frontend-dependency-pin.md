# Frontend Dependency Pinning

**Updated:** 2026-05-16

## Why pins exist

`apps/web/package.json` uses concrete frontend dependency versions for beta reproducibility. Avoid `latest` ranges because fresh installs could pull breaking React, Vite, TypeScript, or test-tool changes without a planned upgrade.

## Source of pinned versions

Pinned versions were taken from the existing installed/lockfile-resolved packages in `apps/web/package-lock.json`:

- `@vitejs/plugin-react` 6.0.2
- `vite` 8.0.13
- `typescript` 6.0.3
- `react` 19.2.6
- `react-dom` 19.2.6
- `lucide-react` 1.16.0
- `ws` 8.20.1
- `tsx` 4.22.0
- `@types/react` 19.2.14
- `@types/react-dom` 19.2.3

## Verification commands

Run from `apps/web`:

```bash
npm install
npm run build
npm run test:phase12
```

After Phase 17 test tooling lands, also run:

```bash
npm run test
```

## Upgrade policy

Future frontend upgrades should be explicit plan work:

1. Change `apps/web/package.json` pins intentionally.
2. Regenerate `apps/web/package-lock.json` with `npm install`.
3. Run build and all frontend tests.
4. Record notable breaking changes or migration notes in the plan summary.

Do not reintroduce `latest` ranges for beta-critical dependencies.
