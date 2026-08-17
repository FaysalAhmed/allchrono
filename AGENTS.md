# AGENTS.md — AllChrono Take-Home

## GitFlow Workflow
- `master` — production-ready code (current default branch)
- `develop` — integration branch for next release
- `feature/*` — branched off `develop`, merged back to `develop`
- `release/*` — branched off `develop`, merged to `develop` and `master`
- `hotfix/*` — branched off `master`, merged to `master` and `develop`

## Branch Commands
```bash
git checkout -b develop master                     # create develop from master (once)
git checkout -b feature/my-feature develop         # start feature
git checkout -b release/1.0.0 develop              # start release
git checkout -b hotfix/1.0.1 master                # start hotfix

git checkout develop && git merge --no-ff feature/my-feature && git push    # finish feature
git checkout master && git merge --no-ff release/1.0.0 && git push           # finish release
git checkout master && git merge --no-ff hotfix/1.0.1 && git push            # finish hotfix
```

## GitFlow Rules
- Always branch from the correct base (`develop` for features/releases, `master` for hotfixes)
- Merge with `--no-ff` to preserve branch history
- Run tests before merging; CI must pass
- Tag releases on `master`: `git tag -a v1.0.0 -m "release" && git push --tags`
- **Mandatory GitFlow Execution**: Whenever making any changes or edits to files in this project, ALWAYS utilize GitFlow. Create a new `feature/*` branch off `develop` (or switch to an existing related feature branch), perform the file updates on that branch, commit (`git add`, `git commit`), push to remote (`git push -u origin feature/...`), and create a Pull Request targeting `develop` (e.g., `gh pr create --base develop`).
- NEVER commit or push directly to `master` or `develop`.

## Do Not
- Push directly to `master` or `develop` without a PR
- Rebase public/shared branches
- Delete branches before merge is confirmed

## Source of Truth
`AllChrono_TakeHome_Project.md` is the spec. Follow domain names, states, and invariants exactly. Do not invent extra states or rename entities without writing an ADR.

## Repo Layout
- `backend/` — NestJS + Prisma + Postgres
- `frontend/` — Next.js 14+ App Router
- `docs/` — ADRs, SAD, SRS, API spec, walkthrough
- `docker-compose.yml` — single-command infra (Postgres + backend + frontend)
- `docker-compose.isolated.yml` — standalone file for scratch/verification runs on separate free ports
- `.github/workflows/quality.yml` — CI: lint, format, typecheck, tests (backend + frontend)

## Quick Commands
```bash
docker compose up --build                  # start everything
docker compose exec backend npm run seed   # seed 1 seller, 1 buyer, 1 authenticator, 3 watches
docker compose exec backend npm run test   # backend unit tests
docker compose exec backend npm run test:e2e  # backend e2e tests
docker compose exec frontend npm test      # frontend tests
```

## Code Quality Enforcement
- **Pre-commit hook** (husky + lint-staged): ESLint `--fix --max-warnings 0` + Prettier `--write` on staged files, then `tsc --noEmit` across both projects.
- **CI workflow** (`quality.yml`): runs on push to `develop`/`master` and PRs targeting them. Fails immediately on unformatted code, lint errors, or type errors.
- **Prettier config**: single `.prettierrc.json` at repo root (`singleQuote`, `trailingComma: "all"`). Runs across both `backend/` and `frontend/` for consistent formatting.

## Isolated Docker Compose Runs (Mandatory for Verification Work)
Any scratch, smoke-test, or verification run that starts the stack MUST use an
**isolated project name and distinct free host ports**, and MUST be torn down
afterwards. Never reuse the default `allchrono` project for throwaway runs and
never leave those containers behind.

```bash
# 1. Pick a unique project name and port range (free ports per container).
#    Defaults: postgres 55432, backend 3101, frontend 3300 (no base-port collisions).
docker compose -p <project-name> -f docker-compose.isolated.yml up --build -d

# 2. Run anything you need inside that project (seed, tests, curl the API).
docker compose -p <project-name> -f docker-compose.isolated.yml \
  exec backend npm run seed
curl http://localhost:${BACKEND_HOST_PORT:-3101}/watches
curl http://localhost:${FRONTEND_HOST_PORT:-3300}/

# 3. After completion, delete the containers (and the named volume) — leave nothing running.
docker compose -p <project-name> -f docker-compose.isolated.yml down -v
```

Rules:
- Every run gets `-p <project-name>` (project names must be unique per run).
- `docker-compose.isolated.yml` is a **standalone** file — do NOT pass
  `-f docker-compose.yml` together with it (compose concatenates `ports`, so
  the base ports would collide).
- Each container publishes a different free host port (override via
  `POSTGRES_HOST_PORT` / `BACKEND_HOST_PORT` / `FRONTEND_HOST_PORT` if the
  defaults are taken).
- After the verification is complete, ALWAYS run `down -v` to delete the
  containers and the project volume.

## Env / Secrets
- `PASSPORT_SIGNER_PRIVATE_KEY` — required for passport signing (static keypair)
- `JWT_SECRET` — JWT signing secret
- `DATABASE_URL` — set by compose to `postgresql://allchrono:allchrono@postgres:5432/allchrono`
- `NEXT_PUBLIC_API_URL` — frontend points to backend (`http://localhost:3001`)

## Generated Code
- `backend/prisma/client` — generated by `npx prisma generate`
- Migrations live in `backend/prisma/migrations/`; run `npx prisma migrate dev` against local DB

## Testing Requirements
- Docker must be running before tests that hit the API
- Integration tests use Supertest against the NestJS app; no browser needed
- Seed script must run before e2e tests that depend on demo data

## Hard Invariants
- At most one non-terminal Trade per watch (partial unique index + application check)
- Funds flow to seller **only** via `RELEASED` from `ESCROW_FUNDED`
- Passport ledger is **append-only**: no UPDATE, DELETE, or reorder
- Buyer and Seller see different Trade projections; neither sees the other's payment details
- Escrow funding is idempotent on `Idempotency-Key`: same key + different body = 409
- Commission is fixed at **7%** of gross

## Trade State Machine
Allowed transitions only:
`DRAFT` → `PENDING_AUTH` → `AUTH_PASSED` → `ESCROW_FUNDED` → `SHIPPED` → `DELIVERED` → `RELEASED`
`DELIVERED` → `DISPUTED`, then `DISPUTED` → `RELEASED` (resolved for seller) or `DISPUTED` → `REFUNDED_POST_DELIVERY` (resolved for buyer)
Unhappy terminals: `AUTH_FAILED`, `REFUNDED_PRE_SHIP`, `REFUNDED_POST_DELIVERY`, `EXPIRED`, `CANCELLED`, `LOST_IN_TRANSIT`

## Passport Rules
- Stored in Postgres `ledger_entries` with `prev_hash` / `this_hash` (SHA-256 of canonical JSON)
- Append-only is enforced at the database level: a `BEFORE UPDATE OR DELETE` trigger rejects any mutation of `ledger_entries`
- `GET /passport/by-serial/:serial` is public, verifies entire chain on read, returns `verified: boolean`
- Tampered rows must return `verified=false` without throwing

## Module Ownership
| Module | Responsibility |
|--------|---------------|
| `trading` | Trade aggregate, state transitions, 7% commission |
| `watches` | Watch CRUD, listings, Passport link |
| `passport` | Append-only ledger, hash-chain verification, public lookup |
| `authentication` | Stub admin endpoint for auth verdicts |
| `escrow` | Funding, holding, releasing, refunding; idempotency keys |
| `identity` | Users, JWT issuance, role guards |

## Frontend Surfaces
- **Seller Console** (authenticated): dashboard with state-aware actions, create-listing multi-step form with optimistic UI, trade detail with net payout / commission / SLA / passport history
- **Buyer Checkout** (public browse + authenticated purchase): SEO-correct catalogue (RSC, search-param pagination), public watch detail with passport history, checkout with client-side idempotency, post-purchase dispute/release CTAs

## Deliverables
- `docker-compose.yml` + `README.md` with single-command run
- Seed script: 1 seller, 1 buyer, 1 authenticator, 3 watches (DRAFT, active SHIPPED, RELEASED + populated passport)
- ≥2 ADRs in `docs/adr/` (3 already exist; preserve unless justified)
- `docs/walkthrough.md` — state machine, idempotency design, one thing to improve

## Documentation Policy
- Everything discussed in chat (architectural explanations, domain models, state machine specifications, code walkthroughs, design tradeoffs, and interview preparation) MUST be properly documented in Markdown (`.md`) files inside the `docs/` directory.
- All code implementations, custom logic, functions, classes, and code changes in the repository MUST be thoroughly documented and explained in Markdown (`.md`) files inside the `docs/` directory so that every line of code has a clear written technical explanation.


## Do Not
- Pull in ethers.js, testnets, Solidity, or real blockchain tooling
- Over-engineer pricing or KYC (simulated)
- Add CI/Kubernetes/cloud infra
- Deviate from the domain model without an ADR

