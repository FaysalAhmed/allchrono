# Code Quality Gates — Prettier, ESLint, TypeScript

## Problem

Before this change, the monorepo had inconsistent code style enforcement:

- `backend/` owned a Prettier config (`.prettierrc`, single quotes) and wired
  Prettier into ESLint via `eslint-plugin-prettier`, but `frontend/` had **no**
  Prettier config at all and fell back to Prettier's defaults (double quotes).
  Any file edited by a contributor could therefore drift in formatting.
- Nothing prevented committing code that failed ESLint or TypeScript checks —
  style violations and type errors could land on `develop` and only surface
  later in CI/build.
- There was no root-level configuration, no shared tooling, and no CI guard.

## Goal (Issue #72)

1. Pre-commit hooks via **Husky + lint-staged** that run ESLint and Prettier on
   staged `.ts`, `.tsx`, `.json`, `.css` files.
2. **Align ESLint & Prettier rules between `backend/` and `frontend/`** so a
   single source of truth formats both packages identically.
3. A `tsc --noEmit` check on **pre-push**.
4. A **CI workflow** that fails pull requests targeting `develop`/`master`
   when lint, formatting, or type checks fail.

> Note: AGENTS.md historically said "Do Not: Add CI/Kubernetes/cloud infra".
> Issue #72 explicitly requests a CI safeguard, so a minimal GitHub Actions
> workflow (no Kubernetes, no cloud provisioning) is the agreed exception.

## Architecture

```
repo root
├── package.json                     husky + lint-staged + prettier + eslint (root binaries)
├── .prettierrc.json                 THE single formatting source of truth
├── .prettierignore                  excludes generated/prose paths
├── .husky/
│   ├── pre-commit                   npx lint-staged
│   └── pre-push                     npm run typecheck
├── .github/workflows/quality-gates.yml   CI matrix (backend + frontend + tooling)
├── scripts/quality-gates.test.mjs   node:test suite validating the whole setup
├── backend/package.json             adds lint:check, typecheck, format:check
└── frontend/package.json            adds lint:check, typecheck, format:check, prettier devDep
```

## Root Prettier config

`.prettierrc.json` at the repository root is the single source of truth for
both packages:

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 80
}
```

- `backend/.prettierrc` was **deleted** so nothing shadows the root config.
- Both packages inherit the same config because Prettier resolves configuration
  by walking up from the file being formatted until it finds the first config
  file — the root `.prettierrc.json`.
- `eslint-plugin-prettier` (already in `backend/`) means backend ESLint enforces
  Prettier as a lint rule; `frontend/` relies on the shared config plus
  lint-staged and CI `format:check`.

`.prettierignore` excludes generated or hand-authored content that must not be
auto-formatted: `node_modules`, `.next`, `dist`, `coverage`, `*.tsbuildinfo`,
`package-lock.json`, `docs/`, and all `*.md`.

## Pre-commit hooks (Husky v9 + lint-staged)

Root `package.json`:

```json
"prepare": "husky",
"lint:staged": "lint-staged",
...
"lint-staged": {
  "backend/**/*.ts": ["prettier --write", "eslint --fix"],
  "frontend/**/*.{ts,tsx}": ["prettier --write", "eslint --fix"],
  "*.{json,css}": ["prettier --write"]
}
```

- `npm install` at the root runs `prepare: husky`, which installs the hooks
  into `.husky/_` (git `core.hooksPath` points there).
- `.husky/pre-commit` runs `npx lint-staged`, which formats and lints **only
  staged files**:
  - Backend TypeScript → Prettier then ESLint `--fix`.
  - Frontend TypeScript/TSX → Prettier then ESLint `--fix`.
  - JSON/CSS → Prettier `--write`.
- `.husky/pre-push` runs `npm run typecheck`, which runs
  `tsc --noEmit` for both `backend/` and `frontend/`.

### Why ESLint and Prettier binaries live at the root

lint-staged executes binaries from the **root** `node_modules/.bin`. The root
therefore declares `eslint@^8`, `prettier@^3`, `husky@^9`, and
`lint-staged@^15` as devDependencies. ESLint still resolves each file's
configuration by walking up from the file, so `backend/.eslintrc.js` and
`frontend/.eslintrc.json` keep working unchanged.

## Per-package scripts

Both packages expose identical scripts so CI and pre-push use the same commands:

| Script          | backend                                                  | frontend                 |
| --------------- | -------------------------------------------------------- | ------------------------ |
| `lint:check`    | `eslint "{src,apps,libs,test}/**/*.ts"` (no `--fix`)     | `next lint`              |
| `typecheck`     | `tsc --noEmit -p tsconfig.json`                          | `tsc --noEmit`           |
| `format:check`  | `prettier --check .`                                     | `prettier --check .`     |

The existing `lint` script (with `--fix`) is retained for interactive use.

## CI workflow

`.github/workflows/quality-gates.yml` runs on every pull request targeting
`develop` or `master` and on pushes to those branches:

- **backend job:** `npm ci` → `npx prisma generate` → `lint:check` →
  `format:check` → `typecheck` (cwd `backend/`).
- **frontend job:** `npm ci` → `lint:check` → `format:check` → `typecheck`
  (cwd `frontend/`).
- **tooling job (root):** `npm ci` → `npm test` (runs the node:test suite) →
  `npm run format:check` (verifies repo-wide formatting).

Node 20 (matching the runtime images) with npm dependency caching keyed per
package lockfile.

## Config validation tests

`scripts/quality-gates.test.mjs` runs with `node --test` (no extra framework)
and asserts the setup cannot silently regress:

1. A single root Prettier config is resolved identically for backend and
   frontend files.
2. The root config enforces `singleQuote` and `trailingComma: all`.
3. lint-staged covers backend `.ts`, frontend `.ts/.tsx`, and `.json/.css`, and
   every group runs `prettier --write`.
4. Husky hooks exist; `pre-commit` runs lint-staged and `pre-push` runs
   typecheck; `prepare` sets up husky.
5. Both packages expose `lint:check`, `typecheck`, and `format:check`.
6. The CI workflow triggers on `pull_request` to `develop`/`master` and runs all
   three checks.
7. `.prettierignore` excludes generated/prose paths.
8. Both packages depend on Prettier v3.

## Pre-existing failures fixed

Making the gates pass required fixing pre-existing violations on `develop`:

- `backend/src/identity/auth.service.ts` — 2× `no-explicit-any`
  (`(user as any).kycStatus`), replaced with a typed cast to the `KycStatus`
  enum.
- `backend/test/e2e/trade-lifecycle.e2e-spec.ts` — 11× `no-explicit-any`
  from `(global as any).__tradeId`, replaced with a describe-scoped
  `let sharedTradeId: string`.
- Prettier drift in `backend/src/trading/domain/trade-projection.ts`,
  `backend/src/trading/trading.service.spec.ts`,
  `backend/src/trading/trading.service.ts`, and
  `backend/src/watches/watches.controller.ts`.
- The entire repository was reformatted to the unified style (primarily
  print-width line wrapping in the frontend, which had never been Prettier
  formatted).

## Running the gates locally

```bash
npm install                      # root: installs husky + lint-staged, installs hooks
npm run format:check             # repo-wide Prettier check
npm run lint:check               # ESLint for backend + frontend
npm run typecheck                # tsc --noEmit for backend + frontend
npm run format                   # apply Prettier repo-wide
npm test                         # config validation suite (node --test)
```

Committing triggers the pre-commit hook; pushing triggers the pre-push
typecheck.
