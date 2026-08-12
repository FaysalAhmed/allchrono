# Engineering Judgement: What to Build Well, What to Stub Honestly, What to Record

> **Audience**: anyone evaluating AllChrono's engineering choices, plus interview
> preparation. This document explains the judgement framework behind the project:
> why certain parts received production-grade treatment, why others are honest
> stubs, and why the rest is recorded as either a stable ADR or a living roadmap.

## 1. The Framework

A time-boxed project has three buckets, and the judgement call is *which bucket each
piece of work falls into*:

| Bucket | Criterion | Failure mode if wrong |
| :--- | :--- | :--- |
| **Build well** | Invariants that move money or establish trust — a bug here is a platform-killing bug | Silent loss of funds / broken trust |
| **Stub honestly** | Correct-but-expensive infrastructure, rarely exercised, where faking the *edge* is cheap | Fake behaviour leaks into the domain and is mistaken for real |
| **Decision record** | Architectural forks you want stable, plus debt you *know* you owe | Unreviewable history; debt silently accumulates |

The one-line rule this codebase follows:

> **Money and trust get production rigor. Expensive edges get labelled stubs.
> Everything deferred gets written down — as a stable ADR if it was a fork, or a
> living roadmap entry if it was debt.**

---

## 2. What Got Built Well (and Why That's Correct)

The production-grade core is exactly the "money + trust" surface.

### 2.1 Idempotent escrow funding — the full invariant, both sides of the wire

- **Backend**: `EscrowService` (`backend/src/escrow/escrow.service.ts`) checks
  `Idempotency-Key` → `requestBodyHash`; replay returns the cached response,
  same-key/different-body returns **409**, stored in the `IdempotencyKey` table with a
  TTL. See [idempotent-escrow-funding.md](./idempotent-escrow-funding.md).
- **Frontend**: `FundEscrowForm` (`frontend/src/components/FundEscrowForm.tsx:40`)
  persists the key in `localStorage` per trade, reuses it across retries, and
  regenerates on 409.
- A double-tap on "Fund escrow" can never double-charge — the invariant holds even if
  a request is retried by the browser, the network, or a malicious client.

### 2.2 Aggregate guards + database backstops

- In-app: `TradeStateMachine.assertTransition` guards every `Trade` mutation
  (`backend/src/trading/domain/trade.ts`).
- In-DB: `trades_state_check`, `trades_net_payout_check`,
  `trades_buyer_funded_amount_check` and the partial unique index
  `trades_active_watch_key` (`backend/prisma/migrations/20260805100000_db_invariants_check_constraints/migration.sql`).
- Even a raw-SQL write cannot break the core invariants.

### 2.3 Append-only passport ledger

- SHA-256 canonical hash chain with a `BEFORE UPDATE OR DELETE` trigger
  (`backend/prisma/migrations/20260806120000_ledger_append_only_trigger`).
- Public `GET /passport/by-serial/:serial` verifies the whole chain on read and
  returns `verified: boolean` — real cryptographic discipline without fake blockchain
  tooling (see [passport-ledger-architecture.md](./passport-ledger-architecture.md)).

### 2.4 The judgement signal: tests follow rigor

The high-risk code is the most-tested code: domain, state-machine, `Money`/commission,
passport, and idempotency suites — 149 unit tests plus e2e suites. The decision was
*implicit but consistent*: **rigor and test density are applied to the same
surface.**

---

## 3. What Got Stubbed Honestly (and the Discipline Markers)

The stubs are honest because of three observable markers, not just a README claim.

### 3.1 Self-labelling stubs

The event-consumer stubs print `[Notification stub]` / `[Search index stub]`
(`backend/src/trading/events/listeners/trade-notification.listener.ts:17`,
`trade-search-index.listener.ts:16`). Nobody reading a log line can mistake a stub
side-effect for a real email or a real index write.

### 3.2 Simulated at the edge, never in the domain

- **Payments** and **KYC** are simulated at the boundary per the project constraints
  (no Stripe, no ethers.js — see AGENTS.md "Do Not"). The escrow **aggregate is real**
  regardless of how money is moved; only the external rails are faked.
- **Physical authentication** (`authentication` module) is a real delegating
  controller (`backend/src/authentication/authentication.controller.ts`) that records
  `PASS` / `FAIL` / `INCONCLUSIVE` through the trade domain. The *simulation* is the
  external process — no actual watch inspection happens behind the verdict. This is
  the nuance to articulate: **the plumbing is real, the outside world is stubbed.**

### 3.3 Dormant-but-designed plumbing

The disciplined version of a stub is a seam that is fully designed and merely
unwired. `PassportService.appendEntry()` has `eventId` idempotency, `FOR UPDATE`
row-locking, and replay-vs-conflict handling fully built
(`backend/src/passport/passport.service.ts:70`) — it is simply not invoked by the
trade lifecycle yet (see ADR 002 Known Gaps). Activation later is **wiring, not
re-architecture.**

---

## 4. What Got Recorded (and the ADR vs. Roadmap Split)

The clean split keeps ADRs stable and debt visible:

### 4.1 ADRs — stable decisions (docs/adr/)

| ADR | Decision recorded |
| :--- | :--- |
| [001-orm-choice.md](../adr/001-orm-choice.md) | Prisma + raw-SQL constraints over TypeORM/MikroORM |
| [002-event-driven-state-transitions.md](../adr/002-event-driven-state-transitions.md) | Synchronous aggregate transitions over event sourcing; **Known Gaps** section records post-commit events, unwired passport ledger, logging-only stubs |
| [003-passport-hash-chain-in-postgres.md](../adr/003-passport-hash-chain-in-postgres.md) | Postgres SHA-256 hash chain over real blockchain tooling |

ADR 002's amendment is itself an example of judgement: when the decision and the
implementation diverged, the gap was **written down** rather than silently tolerated.

### 4.2 The roadmap — living debt list (docs/improvements.md)

Everything known-but-unbuilt is recorded with priority and effort:
O(1) chain checkpointing, transactional outbox, optimistic/pessimistic locking, SLA
worker jobs, Redis idempotency layering, WebSockets/SSE, Playwright, observability.
This is the honest answer to "what would you improve?" — it is written down *before*
an interviewer asks.

### 4.3 The self-critical capstone (docs/walkthrough.md)

The walkthrough names the O(N) read-time chain verification as the one thing to
improve — admitting the cost of the chosen design in the first-party docs.

---

## 5. The Grey Zones (Real Interview Material)

The framework is easy; the *judgement* lives in the ambiguous cases:

1. **The passport ledger unwired to trade events** — neither "built well" nor
   "stub"; it is **dormant design**. Naming that third state — instead of silently
   half-working — is the judgement. Recorded in ADR 002 Known Gaps.
2. **The `authentication` "stub"** — AGENTS.md calls it a stub, but the code is a
   real delegating controller. The stub is the *external process*, not the plumbing.
   Precision here prevents an interviewer thinking the whole module is fake.
3. **Frontend "optimistic UI" is a banner** — the copy over-claims
   (`frontend/src/app/seller/list/new/page.tsx:75`); the code is honest
   (submit-first, rollback-on-error). Now documented in
   [frontend-rsc-and-data-strategy.md](./frontend-rsc-and-data-strategy.md) §4.
4. **Watch-detail double-fetch** — `generateMetadata` and the page component each
   call `api.getWatch()`. A sloppy-but-cheap tradeoff, correct at this scale, and
   flagged rather than hidden.

---

## 6. Interview Talking Points

- **"What did you build to production-grade, and why those parts?"** — The
  money/trust surface: idempotent escrow (both sides of the wire), aggregate guards
  plus DB backstops, append-only ledger. Failure there is catastrophic; everything
  else is a controlled compromise.
- **"How do you stub without pretending?"** — Three markers: self-labelling log
  lines, simulation at the boundary (never in the domain), and dormant-but-designed
  plumbing so activation is wiring, not re-architecture.
- **"Where do decisions live?"** — ADRs for stable forks (with Known Gaps appended
  when implementation diverges), the roadmap for known debt with priority/effort, and
  the walkthrough for the honest self-criticism.
- **"What's the hardest judgement call?"** — The middle bucket: work that is neither
  finished nor stubbed, like the passport ledger's dormant `appendEntry`. Recognizing
  and *recording* that state is the discipline that keeps a take-home honest.

---

*Related docs: [architecture-evaluation.md](./architecture-evaluation.md) (high-level
inventory), [ddd-discipline.md](./ddd-discipline.md),
[frontend-rsc-and-data-strategy.md](./frontend-rsc-and-data-strategy.md),
[improvements.md](../improvements.md), [walkthrough.md](../walkthrough.md).*
