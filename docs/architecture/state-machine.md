# Trade State Machine & Invariants

## AllChrono — Verified Trade Pipeline

**Document Version:** 1.0
**Date:** 2026-08-04

---

## 1. State Machine

### 1.1 States

| State | Meaning |
|-------|---------|
| **DRAFT** | Seller has created the trade against a watch but has not yet submitted it for authentication. |
| **PENDING_AUTH** | Trade is queued for the authentication step. Buyer is committed but funds are not yet held. |
| **AUTH_PASSED** | Authentication verdict is PASS. Buyer must fund escrow within a deadline. |
| **AUTH_FAILED** | Authentication verdict is FAIL or INCONCLUSIVE. Terminal for this trade. |
| **ESCROW_FUNDED** | Buyer has funded escrow. Seller must hand the watch to the shipping partner within the SLA. |
| **SHIPPED** | Watch has been picked up by the shipping partner. Tracking begins. |
| **DELIVERED** | Watch has been delivered to the buyer. The dispute window opens. |
| **DISPUTED** | Buyer raised a dispute inside the dispute window. Funds are held. |
| **RELEASED** | Funds released to seller. Passport ownership transferred. Terminal (happy path). |
| **REFUNDED_PRE_SHIP** | Funds refunded to buyer before shipment. Terminal (unhappy path). |
| **REFUNDED_POST_DELIVERY** | Funds refunded to buyer after delivery. Terminal (unhappy path). |
| **EXPIRED** | Escrow funding deadline or dispute window expired. Terminal (unhappy path). |
| **CANCELLED** | Trade was cancelled. Terminal (unhappy path). |
| **LOST_IN_TRANSIT** | Watch lost during shipment. Terminal (unhappy path). |

### 1.2 State Transitions

```
                    ┌─────────────────────────────────────────────┐
                    │                                             │
                    ▼                                             │
  ┌──────────┐    ┌──────────────┐    ┌────────────┐             │
  │  DRAFT   │───▶│ PENDING_AUTH │───▶│ AUTH_PASSED│             │
  └──────────┘    └──────────────┘    └─────┬──────┘             │
       │              │            │         │                    │
       │              │            ▼         │                    │
       │              │       ┌──────────┐   │                    │
       │              │       │AUTH_FAILED│───┘                    │
       │              │       └──────────┘  (terminal)            │
       │              │                                          │
       │              └────── CANCELLED (terminal)                │
       │                                                          │
       └──────────────────────────────────────────────────────────┘
                                                          │
                                                          ▼
  ┌──────────────┐    ┌───────────────┐    ┌────────────┐  ┌────────────┐
  │ESCROW_FUNDED │───▶│   SHIPPED     │───▶│  DELIVERED │──▶│  RELEASED  │
  └──────────────┘    └───────────────┘    └────────────┘  └────────────┘
        │                   │                   │
        │                   │                   └──▶ DISPUTED ──┐
        │                   └──▶ LOST_IN_TRANSIT (terminal)    │
        │                                                       │
        └───────────────────────────────────────────────────────┘
                                                          │
                                    ┌───────────────────┘
                                    ▼
                          ┌──────────────────────┐
                          │ REFUNDED_POST_DELIVERY│
                          │ REFUNDED_PRE_SHIP     │
                          │ EXPIRED               │
                          │ CANCELLED             │
                          │ LOST_IN_TRANSIT       │
                          └──────────────────────┘
                            (all terminal)
```

### 1.3 Transition Guards

| Transition | Guard |
|-----------|-------|
| DRAFT → PENDING_AUTH | Seller must have created the trade against a valid watch. |
| DRAFT → CANCELLED | Seller cancels before submission. |
| PENDING_AUTH → AUTH_PASSED | Authenticator records PASS verdict. |
| PENDING_AUTH → AUTH_FAILED | Authenticator records FAIL or INCONCLUSIVE verdict. |
| PENDING_AUTH → CANCELLED | Trade cancelled while awaiting authentication. |
| AUTH_PASSED → ESCROW_FUNDED | Buyer funds escrow within the deadline. |
| AUTH_PASSED → EXPIRED | Buyer fails to fund within the deadline. |
| ESCROW_FUNDED → SHIPPED | Seller marks the trade as shipped with a tracking number. |
| ESCROW_FUNDED → REFUNDED_PRE_SHIP | Funds refunded before shipment (e.g., buyer cancels). |
| SHIPPED → DELIVERED | Shipping webhook confirms delivery. |
| SHIPPED → LOST_IN_TRANSIT | Shipment marked as lost. |
| DELIVERED → RELEASED | Buyer accepts or auto-release after dispute window expires. |
| DELIVERED → DISPUTED | Buyer raises a dispute inside the dispute window. |
| DISPUTED → RELEASED | Dispute resolved in seller's favor. |
| DISPUTED → REFUNDED_POST_DELIVERY | Dispute resolved in buyer's favor. |

---

## 2. Hard Invariants

### Invariant 1: Single Active Trade per Watch

A Watch can be the subject of at most one non-terminal Trade at a time. Two buyers cannot both be in PENDING_AUTH against the same watch.

**Enforcement:**
- Application-level check in the `trading` module before creating or transitioning a trade.
- Partial unique index on `trades(watch_id)` filtered to non-terminal states.

### Invariant 2: Escrow Funds Flow Only via RELEASED

ESCROW_FUNDED is the only state from which funds can flow to the seller's balance, and only via the RELEASED transition. No code path may credit the seller from any other state.

**Enforcement:**
- The `escrow` module's release logic must validate that the current state is ESCROW_FUNDED (or DELIVERED, which implies prior ESCROW_FUNDED).
- Any attempt to credit the seller from a non-ESCROW_FUNDED state must throw an error.

### Invariant 3: Append-Only Passport Ledger

The Passport ledger is append-only. No update, no delete, no reordering. Every entry's `prev_hash` must equal the SHA-256 of the previous entry's canonical JSON form. A REJECTED transition appends a correction entry; it does not mutate history.

**Enforcement:**
- The `passport` module only supports INSERT operations on `ledger_entries`.
- On read, the chain is verified by recomputing each entry's hash and comparing to `this_hash`.
- If a mismatch is found, `verified=false` is returned without throwing.

### Invariant 4: Role-Based Projections

Buyer and Seller see different projections of the same Trade. The buyer sees their funded amount and the dispute deadline; the seller sees their net payout (gross minus commission) and the shipment SLA. Neither sees the other's payment instrument details.

**Enforcement:**
- `GET /trades/:id` returns a role-specific projection based on the caller's JWT role.
- The projection is computed in the `trading` module, not in the database query.

### Invariant 5: Idempotent Escrow Funding

The escrow-funding endpoint must be idempotent on a buyer-supplied idempotency key. A retried request with the same key and the same body must return the original result, not double-fund. A retried request with the same key and a different body must fail with a 409.

**Enforcement:**
- The `escrow` module stores the idempotency key with the request body hash and the response.
- On subsequent requests with the same key, the stored response is returned.
- If the request body differs, a 409 Conflict is returned.

### Invariant 6: Fixed Commission Rate

Commission is 7% of gross. This is a constant for this exercise; do not over-engineer a pricing engine.

**Enforcement:**
- Commission rate is defined as a constant (`COMMISSION_RATE = 0.07`) in the `trading` module.
- Net payout is computed as `grossAmount - (grossAmount * COMMISSION_RATE)`.