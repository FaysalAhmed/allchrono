# AllChrono — Secondary Luxury Watch Platform

AllChrono provides trusted infrastructure for the secondary luxury watch market, featuring a regulated escrow pipeline, authentication verification, and an append-only cryptographic watch passport ledger.

---

## 🚀 Quick Start (Single-Command Run)

Bring up the entire stack (PostgreSQL database, NestJS backend API, and Next.js frontend) with a single command:

```bash
docker compose up --build
```

Once running:
* **Frontend Surface (Next.js)**: [http://localhost:3000](http://localhost:3000)
* **Backend API (NestJS)**: [http://localhost:3001](http://localhost:3001)
* **API Docs (Swagger UI)**: [http://localhost:3001/api](http://localhost:3001/api) — interactive; OpenAPI JSON at [http://localhost:3001/api-json](http://localhost:3001/api-json)
* **PostgreSQL Database**: `localhost:5432` (`allchrono`/`allchrono`)
* **Grafana (metrics/logs/traces)**: [http://localhost:3002](http://localhost:3002) — `admin` / `admin`
* **Prometheus**: [http://localhost:9090](http://localhost:9090)

The full **LGTM observability stack** (Prometheus metrics, Loki logs, Tempo
traces, cAdvisor, Grafana dashboards) starts with the same command — see
[`docs/observability/observability.md`](docs/observability/observability.md).

---

## 🌱 Seed Demo Data

Seed the database with pre-configured demo users (**1 Seller**, **1 Buyer**, **1 Authenticator**) and **3 Watches** across different lifecycle states:

```bash
docker compose exec backend npm run seed
```

### Seeded Account Credentials
| Role | Email | Password |
|---|---|---|
| **Seller** | `seller@allchrono.dev` | `password123` |
| **Buyer** | `buyer@allchrono.dev` | `password123` |
| **Authenticator** | `authenticator@allchrono.dev` | `password123` |
| **Admin** | `admin@allchrono.dev` | `password123` |

### Seeded Watches & Trade States
1. **Rolex Submariner 126610LN**: `DRAFT` state (no active trade, unauthenticated).
2. **Patek Philippe Nautilus 5711/1A**: `SHIPPED` state (active trade, auth passed, escrow funded, tracking number attached).
3. **Audemars Piguet Royal Oak 15500ST**: `RELEASED` state (completed trade, funds released to seller, populated Passport ledger history).

---

## 🧪 Running Tests

### 1. Backend Unit Tests
Runs unit specs covering domain logic, state machine guards, 7% commission rules, and controller handlers:
```bash
docker compose exec backend npm run test
```

### 2. Backend Integration / E2E Tests
Runs Supertest integration suites verifying state transitions, authentication verdicts, and idempotency guarantees against a running database. They run against a dedicated `allchrono_e2e` database so the seeded demo data is never disturbed:

```bash
docker compose exec postgres psql -U allchrono -c "CREATE DATABASE allchrono_e2e;"   # first time only
docker compose exec -e DATABASE_URL=postgresql://allchrono:allchrono@postgres:5432/allchrono_e2e backend npx prisma migrate deploy
docker compose exec -e DATABASE_URL=postgresql://allchrono:allchrono@postgres:5432/allchrono_e2e backend npm run test:e2e
```

### 3. Frontend Component Tests
Runs Jest + React Testing Library unit specs for UI components and API helpers:
```bash
docker compose exec frontend npm test
```

---

## 🏛️ Top 3 Architectural Design Decisions

Detailed Architecture Decision Records (ADRs) are documented under [`docs/adr/`](docs/adr/):

1. **Prisma ORM over TypeORM** ([ADR 001](docs/adr/001-orm-choice.md))
   - **Why:** The project uses TypeScript end-to-end, so compile-time type safety for database queries is non-negotiable. Prisma's schema-first approach keeps the data model in a single version-controlled file and generates a type-safe client automatically. Migrations integrate cleanly with Docker Compose, and the query builder is expressive enough for our CRUD + transaction needs without the boilerplate of raw SQL or the decorator pitfalls of TypeORM.

2. **Synchronous Domain Aggregate State Machine** ([ADR 002](docs/adr/002-event-driven-state-transitions.md))
   - **Why:** The Trade aggregate has a strict lifecycle with hard invariants (at most one active trade per watch, funds only released via `ESCROW_FUNDED → RELEASED`). Synchronous methods inside the aggregate enforce transition guards before any mutation, and the caller persists the whole record in a single Prisma transaction. An event-sourced or async state machine would introduce eventual consistency, outbox/retry complexity, and rehydration logic that is unjustified for a bounded lifecycle with no external audit requirement beyond the Passport ledger.

3. **Append-Only Passport Ledger in PostgreSQL** ([ADR 003](docs/adr/003-passport-hash-chain-in-postgres.md))
   - **Why:** The spec explicitly rules out real blockchain tooling. Postgres gives us ACID guarantees, relational joins to watch data, and the ability to enforce append-only immutability with a `BEFORE UPDATE OR DELETE` trigger. The SHA-256 hash chain provides tamper evidence at the application layer: each entry stores the previous entry's hash, and verification runs on every read. We accepted the O(n) read cost as a known tradeoff for the exercise scope; a production system would add a Merkle root or cached chain hash to short-circuit verification.

---

## 🔮 Next 3 Improvements With More Time

1. **Real-time Trade Updates (WebSockets / SSE)**: Replace polling with Server-Sent Events (SSE) or WebSockets so seller and buyer dashboards receive live status changes (e.g. `AUTH_PASSED`, `ESCROW_FUNDED`) instantly.
2. **Passport Hash-Chain Short-Circuiting**: Introduce a Merkle tree root or cached state hash to skip full $O(N)$ ledger re-computation on reads for long-lived watch passports.
3. **End-to-End Playwright UI Test Suite**: Add automated browser-level E2E tests simulating multi-role interactions across the Seller Console and Buyer Checkout.

---

## 📄 Documentation Links
* [Master Documentation Portal (`docs/README.md`)](docs/README.md)
* [Project Overview & Purpose (`docs/project-overview.md`)](docs/project-overview.md)
* [System Walkthrough (`docs/walkthrough.md`)](docs/walkthrough.md)
* [Architecture Decision Records (`docs/adr/`)](docs/adr/)
* [Trade State Machine Spec (`docs/architecture/trade-state-machine.md`)](docs/architecture/trade-state-machine.md)
* [Idempotent Escrow Funding Spec (`docs/architecture/idempotent-escrow-funding.md`)](docs/architecture/idempotent-escrow-funding.md)
* [Authenticator Console Workflow (`docs/authenticator-console-ui.md`)](docs/authenticator-console-ui.md)
* [Human-Readable Watch Slugs & Routing Architecture (`docs/human-readable-watch-urls.md`)](docs/human-readable-watch-urls.md)
* [Passport Integrity & Routing Guide (`docs/passport-integrity-and-routing.md`)](docs/passport-integrity-and-routing.md)
* [Observability — Metrics, Logs & Traces (`docs/observability/observability.md`)](docs/observability/observability.md)
* [Removal of Quick Demo Login UI (`docs/remove-quick-demo-login.md`)](docs/remove-quick-demo-login.md)
* [Technical Improvement Roadmap (`docs/improvements.md`)](docs/improvements.md)
* [Master Interview Preparation Guide (`docs/interview/interview-preparation.md`)](docs/interview/interview-preparation.md)
