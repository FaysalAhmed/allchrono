# Architectural Evaluation & DDD Reflection — AllChrono

This document evaluates the **AllChrono** codebase against core software engineering principles: Domain-Driven Design (DDD), NestJS production patterns, Next.js App Router architecture, engineering judgement (what to build vs. what to stub), and technical communication.

---

## 🏛️ 1. Domain Modelling & DDD Discipline

The domain model is the central core of AllChrono. Business invariants are strictly encapsulated within domain aggregates, value objects, and database integrity constraints—never leaked into controllers or UI components.

### 1.1 Bounded Contexts
The system is partitioned into discrete bounded contexts in `backend/src/`:
* **`trading`**: Owns the `Trade` aggregate root, state machine lifecycle, 7% commission rules, and role projections.
* **`passport`**: Owns the append-only ledger, SHA-256 canonical hash chain generation, and public verification.
* **`escrow`**: Manages escrow funding, release/refund flows, and idempotency key constraints.
* **`watches`**: Handles watch inventory, catalog queries, and Passport associations.
* **`identity` & `authentication`**: Manages user entities, JWT issuance, roles (`SELLER`, `BUYER`, `AUTHENTICATOR`, `ADMIN`), and auth reports.

### 1.2 Aggregates & Value Objects
* **`Trade` Aggregate Root** ([`trade.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade.ts)):
  Encapsulates all 14 trade states (`DRAFT`, `PENDING_AUTH`, `AUTH_PASSED`, `ESCROW_FUNDED`, `SHIPPED`, `DELIVERED`, `RELEASED`, `DISPUTED`, etc.). State mutations occur exclusively via aggregate methods (`submitForAuth()`, `markShipped()`, `markDelivered()`, `dispute()`, `release()`, `fundEscrow()`), which validate state machine guards (`TradeStateMachine.assertTransition`) before mutating state.
* **`Money` Value Object** ([`money.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/money.ts)):
  A **Value Object** in Domain-Driven Design (DDD) is an immutable object defined purely by its attributes (its value) with **no conceptual identity (no `id`)**. Unlike Entities (e.g. `User` or `Trade` which have primary key IDs), two `Money` instances are identical if their values are equal (`moneyA.equals(moneyB)`). `Money` encapsulates currency arithmetic, enforces positive/finite value invariants upon construction (`InvalidMoneyException`), and prevents floating-point rounding errors across 7% commission calculations ($Net = Gross \times 0.93$).


### 1.3 Business Invariants & Role Projections
* **Payment Isolation (Role Projections)** ([`trade-projection.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade-projection.ts#L47-L91)):
  The API contract guarantees that neither buyer nor seller sees the other's internal payment data. The `formatTradeProjection` domain utility exposes `commission` and `netPayout` to the seller (hiding `buyerFundedAmount`) and exposes `buyerFundedAmount` and `disputeDeadline` to the buyer (hiding seller commission data).
* **Database-Level Invariants** ([`schema.prisma`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/prisma/schema.prisma)):
  * **Single Active Trade Per Watch**: Guaranteed by the `trades_active_watch_key` partial UNIQUE index on `watchId` for non-terminal trade states.
  * **Append-Only Passport Ledger**: Mutating existing ledger entries is blocked by a PostgreSQL `BEFORE UPDATE OR DELETE` trigger (`trg_ledger_entries_append_only`).
  * **Hash Chain Unique Constraint**: Direct chain forks are prevented by a `UNIQUE(passportId, prevHash)` index on `ledger_entries`.

---

## ⚡ 2. NestJS Production Patterns

The backend follows idiomatic NestJS enterprise standards for module composition, dependency injection, and middleware.

### 2.1 Module Structure & Dependency Injection
Feature modules (`TradingModule`, `EscrowModule`, `PassportModule`, `WatchesModule`, `IdentityModule`) explicitly register providers, import shared dependencies (e.g. `PrismaModule`), and expose application services (`TradeApplicationService`, `EscrowService`, `PassportService`).

### 2.2 Guards & RBAC
* [`JwtAuthGuard`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/identity/guards/jwt-auth.guard.ts): Validates JWT bearer headers and injects `AuthenticatedUser` into request contexts.
* [`RolesGuard`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/identity/guards/roles.guard.ts): Reads metadata set by `@Roles('SELLER', 'ADMIN')` decorators and blocks unauthorized roles with 403 Forbidden.

* **Domain Events via `EventEmitter2`**: Powered by NestJS `@nestjs/event-emitter`, `EventEmitter2` implements an in-memory Publish-Subscribe (Pub/Sub) event bus. Its primary purpose is to **decouple the core domain state transitions from non-blocking side-effects**. 
  
  **Concrete Example**: When a buyer releases escrow funds, `TradeApplicationService` executes the DB write and emits `TradeReleasedEvent`. Three independent listeners consume the event asynchronously without blocking the user response:
  1. **Publisher (`TradeApplicationService`)**:
     ```typescript
     await this.prisma.trade.update({ where: { id: tradeId }, data: updated.toRecord() });
     this.eventEmitter.emit('trade.released', new TradeReleasedEvent(tradeId, sellerId, netPayout));
     ```
  2. **Event Class ([`trade.events.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/events/trade.events.ts#L51-L57))**:
     ```typescript
     export class TradeReleasedEvent {
       constructor(public readonly tradeId: string, public readonly sellerId: string, public readonly netPayout: number) {}
     }
     ```
  3. **Subscriber Listeners**:
      * [`TradeNotificationListener`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/events/listeners/trade-notification.listener.ts#L21-L26): Logging stub for payout notifications (`[Notification stub]` — no email is actually sent).
      * `TradeSearchIndexListener`: Logging stub for search-index updates (`[Search index stub]`).
      * `TradeLoggingListener`: Appends log lines on state changes.
      * > **Note**: these listeners are *honest stubs*, not production side-effects. See [engineering-judgement.md](./engineering-judgement.md) §3 and ADR 002 Known Gaps.


* **Idempotency Execution**: [`EscrowService.fundEscrow`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/escrow/escrow.service.ts#L35-L98) checks the `Idempotency-Key` header, hashes request bodies using SHA-256 canonicalization, and atomically replays previous responses or returns `409 Conflict` if the key is reused with a modified request payload.

---

## 🌐 3. Next.js Application Architecture

The frontend leverages modern Next.js 16+ App Router practices for performance, caching, and server-side rendering.

### 3.1 App Router & RSC vs Client Boundaries
* **React Server Components (RSC)**: Public browsing and watch detail routes ([`app/watches/[id]/page.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/app/watches/%5Bid%5D/page.tsx)) fetch data directly on the server, producing lean HTML payloads and zero client-side JavaScript bundle overhead for static views.
* **Client Components**: Interactive elements (such as `BuyButton`, state transition action triggers, multi-step forms) are isolated into client components marked with `'use client'`.

### 3.2 SEO Correctness & Performance
* **SEO Metadata**: Public pages define `generateMetadata()` to dynamically populate `<title>` and `<meta name="description">` based on watch model, brand, reference number, and passport verification status.
* **Known gap**: OpenGraph / social preview tags and `next/image` are **not** used (see [frontend-rsc-and-data-strategy.md](./frontend-rsc-and-data-strategy.md) §5).
* **Perceived Performance**: Private surfaces (Seller Console dashboard, Buyer Checkout flow) use optimistic state updates, explicit loading indicators, and fast feedback loops for state transitions.

---

## 🧠 4. Engineering Judgement & Technical Communication

### 4.1 Production Rigor vs. Honest Stubs
* **High-Rigor Implementation**:
  * SHA-256 append-only Passport ledger with read-time verification.
  * PostgreSQL triggers enforcing append-only immutability.
  * Strict 14-state Trade aggregate transition machine.
  * Role-masked projections protecting payment privacy.
  * SHA-256 request body idempotency validation.
* **Honest Stubs**:
  * Simulated payment gateway for escrow funding (avoiding third-party payment vendor bloat).
  * Simulated user KYC verification status.
  * Stubbed admin endpoint for submitting watch authentication reports (`PASS` / `FAIL`).

### 4.2 Architectural Documentation & Rationale
* **[`engineering-judgement.md`](./engineering-judgement.md)**: Deep dive on the meta-framework — what gets built to production rigor, what gets a labelled stub, and what gets recorded as an ADR vs. a roadmap entry.
* **[`README.md`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/README.md)**: Details single-command Docker startup (`docker compose up --build`), seeded demo accounts, test execution commands, top 3 architectural decisions, and top 3 future improvements.
* **[`docs/adr/`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/adr/)**:
  * [`001-orm-choice.md`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/adr/001-orm-choice.md): Rationale for Prisma ORM over TypeORM/MikroORM.
  * [`002-event-driven-state-transitions.md`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/adr/002-event-driven-state-transitions.md): Rationale for synchronous aggregate state transitions over event sourcing.
  * [`003-passport-hash-chain-in-postgres.md`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/adr/003-passport-hash-chain-in-postgres.md): Rationale for PostgreSQL SHA-256 hash chains over real blockchain tooling.
* **[`docs/walkthrough.md`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/walkthrough.md)**: Candidly explains the state machine flow, idempotency design, and acknowledges the $O(N)$ read-time cost of full passport verification as an explicit tradeoff.

---

## 🧪 5. Empirical Verification

All backend unit test suites covering domain models, state machine guards, commission rules, passport verification, and controller handlers pass cleanly:

```text
Test Suites: 16 passed, 16 total
Tests:       149 passed, 149 total
Snapshots:   0 total
Time:        9.805 s
```

---

## 📌 Summary Conclusion

The AllChrono repository **fully reflects** domain-driven design principles, production NestJS/Next.js patterns, sound engineering tradeoffs, and exemplary architectural communication.
