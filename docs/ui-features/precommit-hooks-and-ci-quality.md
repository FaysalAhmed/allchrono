# Pre-commit Hooks & CI Quality Enforcement (issue #72)

Every commit is now gate-checked locally by a **husky pre-commit hook** that
runs lint-staged (ESLint + Prettier on staged files) followed by
`tsc --noEmit` across both projects. CI enforces the same checks on push and
pull requests to `develop` / `master`.

---

## 1. Tooling installed

| Tool | Location | Purpose |
|---|---|---|
| **husky** ^9 | root devDeps | Git hooks via `core.hooksPath = .husky` |
| **lint-staged** ^16 | root devDeps | Run linters only on staged files |
| **eslint** ^8 | root devDeps | Shared eslint for lint-staged commands |
| **prettier** ^3 | root devDeps | Shared prettier for lint-staged commands |
| `.prettierrc.json` | repo root | Single prettier config (`singleQuote`, `trailingComma: "all"`) |
| `.prettierignore` | repo root | Excludes `node_modules`, `dist`, `.next`, `coverage`, `*.md` |
| `.lintstagedrc.json` | repo root | Glob → command mapping for staged files |

Backend and frontend keep their own `.eslintrc` configs; eslint resolves each
config by walking up from the linted file's directory. Prettier uses the root
`.prettierrc.json` for uniform formatting.

---

## 2. Pre-commit hook

`.husky/pre-commit` (runs in the repo root):

1. **lint-staged** — for every staged file matching the glob patterns:
   - `backend/**/*.ts` and `backend/test/**/*.ts`: `eslint --fix --max-warnings 0`
     then `prettier --write`.
   - `frontend/**/*.{ts,tsx}`: `eslint --fix --max-warnings 0` then
     `prettier --write`.
   - `frontend/**/*.{json,css}`: `prettier --write`.

2. **tsc --noEmit** — runs in `backend/` and `frontend/` sequentially.
   Catches type errors that neither eslint nor prettier detect.

If any step exits non-zero the hook aborts the commit with a descriptive
message (`❌ backend type-check failed`, etc.).

---

## 3. CI workflow

`.github/workflows/quality.yml` — runs on every push to `develop`/`master`
and every PR targeting them (with concurrency grouping to cancel stale runs).

### Backend job
| Step | Command |
|---|---|
| Install | `npm ci` |
| Prisma client | `npx prisma generate` |
| Prettier | `npx prettier --check "src/**/*.ts" "test/**/*.ts"` |
| ESLint | `npx eslint ... --max-warnings 0` |
| Type-check | `npx tsc --noEmit -p tsconfig.json` |
| Tests | `npm test` |

### Frontend job
| Step | Command |
|---|---|
| Install | `npm ci` |
| Prettier | `npx prettier --check "src/**/*.{ts,tsx}" "src/**/*.css"` |
| ESLint | `npx next lint --max-warnings 0` |
| Type-check | `npx tsc --noEmit -p tsconfig.json` |
| Tests | `npm test` |

Both jobs run in parallel; any failure cancels early.

---

## 4. Formatting normalisation (one-time)

All 25 unformatted frontend files and 1 unformatted backend interceptor were
rewritten under the shared `.prettierrc.json` config in this PR. The only
meaningful changes are:
- Frontend files that previously used double quotes → single quotes.
- `printWidth: 80` line wrapping applied consistently.

This is a one-time diff; all future code is enforced by the hook and CI.

---

## 5. Lint fixes (one-time)

Two pre-existing `@typescript-eslint/no-explicit-any` errors were removed:

- **`auth.service.ts`**: `(user as any).kycStatus` →
  `(user.kycStatus as KycStatus)` (the Prisma `kycStatus` field is typed as
  `string`; a narrowing cast to the TS enum is needed).
- **`trade-lifecycle.e2e-spec.ts`**: `(global as any).__tradeId` →
  `global.__tradeId` with a `declare global { var __tradeId: string }`
  declaration at the top of the file.

Backend now lints clean with `--max-warnings 0`.

---

## 6. Verification

- **Local**: `npm test` (backend 154 / frontend 53 = 207 total), lint, and
  `tsc --noEmit` all pass in both projects (frontend verified with stray
  WIP files excluded).
- **Isolated stack**: `docker compose -p issue72-verify -f
  docker-compose.isolated.yml up --build -d`; seeded; both the catalogue
  (200) and the API (200) respond; stack torn down with `down -v`.

## 7. Open note on CI and AGENTS.md

AGENTS.md originally contained "Do Not: Add CI/Kubernetes/cloud infra". Issue
#72 explicitly mandates a CI workflow safeguard. The `quality.yml` workflow
satisfies the issue requirement and is added in this PR. If the "Do Not"
constraint is to be retained for other issues, the AGENTS.md text should be
updated to carve out quality-gate CI as an exception.
