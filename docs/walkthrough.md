# Walkthrough: State Machine, Idempotency, and Tradeoffs

## Trade State Machine

The Trade aggregate moves through a strict state machine with six hard invariants.

### Happy Path

```
DRAFT → PENDING_AUTH → AUTH_PASSED → ESCROW_FUNDED → SHIPPED → DELIVERED → RELEASED
```

Each transition is a method on the Trade aggregate root (`submitForAuth`, `recordAuthVerdict`, `fundEscrow`, `markShipped`, `markDelivered`, `release`). Every method validates the guard before mutating state. If the guard fails, it throws — the aggregate never enters an invalid state.

### Unhappy Paths

From `PENDING_AUTH`: `AUTH_FAILED` or `CANCELLED`.
From `AUTH_PASSED`: `EXPIRED` if the buyer doesn't fund in time.
From `ESCROW_FUNDED`: `REFUNDED_PRE_SHIP`.
From `SHIPPED`: `LOST_IN_TRANSIT`.
From `DELIVERED`: `DISPUTED` (buyer raises a dispute), then either `RELEASED` or `REFUNDED_POST_DELIVERY`.

All unhappy terminals are terminal — no transitions out.

### Key Design Choice

State transitions are synchronous methods inside the aggregate. We emit domain events after successful transitions for side effects (notifications, search indexing), but the state change itself is atomic and transactional.

## Idempotency Design

Escrow funding is the only write operation that requires idempotency. The client sends an `Idempotency-Key` header.

### Flow

1. Client sends `POST /trades/:id/fund-escrow` with `Idempotency-Key` header and `{ amount }` body.
2. Backend hashes the request body (`SHA-256`).
3. Backend checks `idempotency_keys` table for the key.
   - **Key exists, body hash matches** → return cached response (200).
   - **Key exists, body hash differs** → return 409 Conflict.
   - **Key doesn't exist** → process funding, store key + body hash + response, return 201.
4. All of this runs inside a database transaction.

### Why a table, not Redis?

The idempotency record must survive process restarts and be queryable alongside the trade. Postgres gives us both durability and relational consistency for free.

## Key Areas for System Improvement

### 1. One Thing I'm Not Proud Of: O(N) Passport Chain Verification
The passport chain verification is $O(N)$ on every read. For a production system with long chains, a materialized path, Merkle tree root, or cached checkpoint hash column should be added so verification can short-circuit to $O(1)$ / $O(\Delta)$. For this exercise, full recomputation is acceptable but naive under scale.

### 2. Full Architecture Improvement Roadmap
For a complete, categorized breakdown of technical, architectural, operational, and UX improvements (including SLA Cron Workers, Optimistic Locking, Outbox Event Pattern, Redis Idempotency Key TTL, WebSockets/SSE Live Updates, and KMS Key Rotation), see:
👉 [**AllChrono Technical Improvement Roadmap (`docs/improvements.md`)**](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/improvements.md)

