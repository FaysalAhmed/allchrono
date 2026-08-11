# Domain Modelling & DDD Discipline

> **Audience**: anyone reviewing or extending the AllChrono backend, plus interview
> preparation. This document explains *how* the project applies Domain-Driven Design
> thinking: bounded contexts, aggregates, value objects, and — most importantly —
> the discipline of keeping business invariants inside the domain instead of letting
> them leak into controllers and services.

## 1. Thesis

The AllChrono backend follows **tactical DDD** in a pragmatic, module-scoped form:

- Business state and its rules are encapsulated in **aggregates** and **value objects**
  under `backend/src/trading/domain/` and the focused services of the other contexts
  (e.g. the hash-chain logic in `backend/src/passport/passport-signer.service.ts`).
- Controllers are **thin** — they only parse requests, delegate, and let NestJS
  exception filters translate errors to HTTP responses.
- Services are an **application layer**: they orchestrate persistence, emit events,
  enforce authorization and idempotency — but they call into the domain to perform
  state changes. They do **not** re-implement business rules.
- The hardest invariants (append-only ledger, one-active-trade, exact commission)
  are additionally enforced at the **database level** as defense in depth.

The single most important design principle in this codebase:

> **If a rule is about how the business may evolve (state transitions, money,
> ownership, ledger integrity), it lives in the domain. If a rule is about *who may
> invoke it or how many times*, it lives at the application boundary.**

---

## 2. Bounded Contexts

The backend is split into six modules (`backend/src/<module>/`), each owning a slice
of the ubiquitous language:

| Bounded Context | Module | Aggregate(s) / Core types | Responsibility |
| :--- | :--- | :--- | :--- |
| **Trading** | [`backend/src/trading/`](../../backend/src/trading) | `Trade`, `Watch`, `Money`, `TradeStateMachine` | Trade aggregate, legal state transitions, 7% commission, role projections |
| **Passport** | [`backend/src/passport/`](../../backend/src/passport) | `PassportSignerService`, hash-chain verifier | Append-only SHA-256 hash chain, public serial lookup |
| **Escrow** | [`backend/src/escrow/`](../../backend/src/escrow) | `IdempotencyKey` | Funding, holding, releasing, refunding; idempotency keys |
| **Watches** | [`backend/src/watches/`](../../backend/src/watches) | `Watch` catalog entity | Watch CRUD, listing, passport association |
| **Identity** | [`backend/src/identity/`](../../backend/src/identity) | `User`, `RolesGuard` | Users, JWT issuance, role guards |
| **Authentication** | [`backend/src/authentication/`](../../backend/src/authentication) | `AuthVerdict` | Stub admin endpoint for physical verification verdicts |

### 2.1 How the contexts relate

DDD purists would put an **Anti-Corruption Layer (ACL)** between contexts and give
each one a published language. This project deliberately uses **module boundaries
with explicit, narrow dependencies** instead:

- **Escrow → Trading**: `EscrowService` depends on `TradeApplicationService` (the
  trading context's application service) to load a trade, hydrate the `Trade`
  aggregate, and perform `fundEscrow` / `release` / `refund*`. The escrow context
  never mutates trade state directly — it asks the trading context to do it.
- **Watches → Trading**: `watches.service.ts` imports `TERMINAL_TRADE_STATES` from
  the trading domain to compute listing status. It reuses the domain constant rather
  than re-declaring the terminal-state set, so the two contexts cannot drift.
- **Trading ↔ Passport**: decoupled via domain events (`trade.state.changed`,
  `auth.verdict.recorded`) emitted by the trading application service; the passport
  context listens and appends ledger entries.

### 2.2 Honest limitation

These are **module-scoped bounded contexts**, not full DDD contexts with dedicated
ACLs and anti-corruption translators. That is a deliberate tradeoff for a codebase of
this size: the dependencies above are narrow, unidirectional, and each cross-context
dependency is a reviewable seam. See
[`architecture-evaluation.md`](./architecture-evaluation.md) for the full tradeoff
discussion.

---

## 3. Aggregates

An aggregate is a cluster of entities that is treated as a single unit for the
purpose of data changes. Business invariants apply at the aggregate boundary; the
aggregate **refuses** to enter an invalid state.

### 3.1 `Trade` — the aggregate root

`backend/src/trading/domain/trade.ts` is the aggregate root of the trading context.

- **Encapsulated state**: a private `TradeData` object, mutated only by domain
  methods.
- **Every mutation is guarded**: each state-changing method first calls
  `TradeStateMachine.assertTransition(current, target)` and throws
  `InvalidTradeTransitionException` if the move is illegal.
- **Cross-field invariants inside methods**, not in callers:
  - `fundEscrow(amount)` requires the exact gross price and throws
    `EscrowAmountMismatchException` otherwise ([`trade.ts:229`](../../backend/src/trading/domain/trade.ts#L229)).
  - `release()` and `refundPreShip()` throw `TradeNotFundedException` if the trade
    was never escrow-funded ([`trade.ts:201`](../../backend/src/trading/domain/trade.ts#L201)).
  - `createDraft()` computes `commission = gross × 0.07` and
    `netPayout = gross − commission` once, in exact decimal, at creation time
    ([`trade.ts:63`](../../backend/src/trading/domain/trade.ts#L63)).
- **Hydration, not event-sourcing**: `Trade.fromRecord(record)` rebuilds the
  aggregate from the current DB row; `toRecord()` snapshots it back. There is no
  event stream to replay (see §6).

**Why this matters**: a caller cannot put a trade into `RELEASED` without funds, or
`SHIPPED` from `DRAFT`, because the guard lives in the object that owns the state —
not in whichever controller happens to call it.

### 3.2 `Watch` — listing invariant

`backend/src/trading/domain/watch.ts` owns the "one active trade per watch"
invariant:

```ts
assertNoActiveTrade(): void {
  if (this.hasActiveTrade()) throw new WatchAlreadyHasActiveTradeException();
}
```

`hasActiveTrade()` uses `TERMINAL_TRADE_STATES` from the shared state machine, so the
definition of "active" is owned by the domain. This is mirrored by the partial unique
index `trades_active_watch_key` in Postgres — the aggregate decides, the database
guarantees.

### 3.3 State machine as a domain policy object

`backend/src/trading/domain/trade-state-machine.ts` is the **single source of truth**
for legal transitions:

```ts
export class TradeStateMachine {
  static assertTransition(from: TradeState, to: TradeState): void {
    if (!this.canTransition(from, to)) {
      throw new InvalidTradeTransitionException(from, to);
    }
  }
}
```

`ALLOWED_TRANSITIONS` is a pure data table — `DRAFT → PENDING_AUTH`, etc. There is no
second copy of this table anywhere in the codebase.

---

## 4. Value Objects

Value objects are immutable, interchangeable values whose identity is their content.

### 4.1 `Money` — exact decimal arithmetic

`backend/src/trading/domain/money.ts` wraps a validated non-negative finite number
and exposes `plus`, `minus`, `times`, `equals`. Commission and payout use
`Math.round(x * 100) / 100` inside `times(rate)` to avoid floating-point drift.

- Constructed via `Money.of(amount)` (rejects negative / non-finite).
- The 7% commission is computed **once** in `Trade.createDraft` and stored as
  denormalized `commission` / `netPayout` columns — auditable in the DB, no drift on
  every read.

### 4.2 Enums as domain values

- `TradeState` (`backend/src/trading/enums/trade-state.enum.ts`) — the 14 states.
- `AuthVerdict` (`backend/src/trading/enums/auth-verdict.enum.ts`) — `PASS` / `FAIL` / `INCONCLUSIVE`.
- `WatchStatus` (`backend/src/watches/enums/watch-status.enum.ts`) — derived by
  `watches.service.ts` from the domain's terminal-state set.
- `canonicalHash` (`backend/src/escrow/idempotency.util.ts`) — canonicalizes a
  request body to a stable value for idempotency keying (a value object in spirit).

---

## 5. Invariant-Placement Discipline

This is the heart of the topic. Below is an audit of every hard invariant in
`AGENTS.md` / the spec, and exactly where it is enforced.

| # | Invariant | Primary enforcement (domain) | Backup (DB / boundary) |
|---|---|---|---|
| 1 | Legal trade transitions only | `TradeStateMachine.assertTransition` called from every `Trade` method | DB CHECK `trades_state_check` restricts state to the 14 values (does **not** validate transitions) |
| 2 | Escrow amount == gross price | `Trade.fundEscrow` throws `EscrowAmountMismatchException` | DB CHECK `trades_buyer_funded_amount_check` (positive when set); application translates to 400 |
| 3 | Release/refund only from funded trade | `Trade.release` / `refundPreShip` throw `TradeNotFundedException` | (application translates to 409) |
| 4 | 7% gross commission | `Trade.createDraft` via `Money.times(0.07)` | DB CHECK `trades_net_payout_check` = `netPayout = grossPrice - commission`, plus `trades_gross_price_check` / `trades_commission_check` |
| 5 | At most one non-terminal trade per watch | `Watch.assertNoActiveTrade` | partial unique index `trades_active_watch_key` |
| 6 | Passport ledger append-only | hash-chain signing + read-time verification in `passport.service.ts` / `passport-signer.service.ts` | Postgres `BEFORE UPDATE OR DELETE` trigger (`20260806120000_ledger_append_only_trigger`) |
| 7 | Buyer/Seller payment isolation | `formatTradeProjection` in `trading/domain/trade-projection.ts` | field selection in `TRADE_INCLUDE` |
| 8 | Escrow funding idempotent on `Idempotency-Key` | (application concern, see §5.2) | `IdempotencyKey` table + unique constraint |

### 5.1 What must NOT leak into controllers

A red flag in DDD is a controller (or service) that re-derives a business rule from
raw data. Concrete evidence that this does **not** happen here:

- **`trading.controller.ts`** (77 lines) only maps routes → service methods and
  declares `@Roles(...)`. No `if (trade.state === ...)` anywhere in it.
- **`watches.service.ts`** computes `WatchStatus` by *importing*
  `TERMINAL_TRADE_STATES` from the domain — the rule source is the domain, the
  service is only a reader.
- **`escrow.service.ts`** has no transition logic; it checks *authorization*
  (`assertBuyer`, `assertBuyerOrAdmin`, `assertAdmin`) and delegates state changes to
  `TradeApplicationService`, which hydrates the aggregate and calls its methods.

### 5.2 What intentionally lives at the application boundary

Two categories of concern are **correctly** outside the domain:

1. **Authorization** ("who may act"): role guards on controllers
   (`@Roles('BUYER', 'ADMIN')`) and explicit `assertBuyer*` checks in
   `escrow.service.ts`. This is application security, not domain behavior — the
   domain has no concept of a JWT.
2. **Idempotency** ("how many times may it act"): the `Idempotency-Key` envelope in
   `escrow.service.ts` (replay vs. 409 conflict on hash mismatch). This is a
   transport/idempotency concern, not a rule about trades. It wraps the domain call
   rather than living inside it.

These are separated from business rules so the domain can stay pure and testable
with zero HTTP/framework dependencies.

---

## 6. What is deliberately NOT done (honest tradeoffs)

Interviewers appreciate candour here:

- **No event sourcing.** The aggregate is hydrated from the current DB row, not a
  stream of events. This trades audit-replay capability for simpler persistence and
  the ability to add invariant columns (commission, SLA deadlines) as first-class
  fields.
- **Module-scoped contexts, not full DDD BCs.** No ACLs / published language; the
  narrow unidirectional dependencies documented in §2.1 are the chosen seam.
- **In-memory `EventEmitter2`, not a transactional outbox.** Domain events are
  emitted after commit in the same process; a crash between commit and emit could
  drop an event (see
  [`../interview/interview-preparation.md`](../interview/interview-preparation.md)
  Tradeoff 3).
- **The projection formatter carries business meaning.** `formatTradeProjection`
  lives in `trading/domain/` on purpose: payment isolation is a business invariant,
  and forcing it to the application boundary would let a caller accidentally leak
  `buyerFundedAmount` to the seller.

---

## 7. Interview Talking Points

- **"Where do the business rules live?"** — In aggregates (`Trade`, `Watch`) and
  domain policy (`TradeStateMachine`, `Money`), all under `backend/src/trading/domain/`.
  Controllers are thin; services orchestrate; nothing re-derives a rule from raw
  state.
- **"How do you stop a trade from being released without escrow funds?"** —
  `Trade.release()` throws `TradeNotFundedException` before mutating; the exception
  is translated to a 409 at the boundary. The rule cannot be bypassed by any caller.
- **"What happens when the domain and the database disagree?"** — They can't on the
  critical invariants: the append-only trigger and the partial unique index are the
  final backstop, so even a raw SQL mutation can't break them.
- **"Why is idempotency not in the domain?"** — Because it's about *how many times*
  a request may be applied, not *what a valid trade looks like*. Keeping it at the
  boundary keeps the aggregate free of transport concerns.

---

*Related docs: [trade-state-machine.md](./trade-state-machine.md),
[passport-ledger-architecture.md](./passport-ledger-architecture.md),
[idempotent-escrow-funding.md](./idempotent-escrow-funding.md),
[architecture-evaluation.md](./architecture-evaluation.md).*
