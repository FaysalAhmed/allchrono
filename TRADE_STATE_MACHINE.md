# 🔄 AllChrono Trade State Machine Specification & Diagrams

> **File**: `docs/TRADE_STATE_MACHINE.md`  
> **Source of Truth**: [`trade-state-machine.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade-state-machine.ts)  
> **Aggregate Root**: [`trade.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade.ts)

---

## 📑 Overview

The `Trade` aggregate root moves through a strictly enforced state machine consisting of **14 total states**:
- **1 Initial State**: `DRAFT`
- **6 Active Intermediate States**: `PENDING_AUTH`, `AUTH_PASSED`, `ESCROW_FUNDED`, `SHIPPED`, `DELIVERED`, `DISPUTED`
- **7 Terminal States**: `RELEASED` (Happy terminal), `AUTH_FAILED`, `REFUNDED_PRE_SHIP`, `REFUNDED_POST_DELIVERY`, `EXPIRED`, `CANCELLED`, `LOST_IN_TRANSIT`

All state transitions are validated by `TradeStateMachine.assertTransition(from, to)`. Attempting an unauthorized transition throws `InvalidTradeStateException`, ensuring the aggregate never enters an invalid state.

---

## 🎨 1. Visual State Machine Diagram (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Create Listing / Initiate Trade

    DRAFT --> PENDING_AUTH : Submit for Auth
    DRAFT --> CANCELLED : Cancel Trade

    PENDING_AUTH --> AUTH_PASSED : Auth Verdict PASS
    PENDING_AUTH --> AUTH_FAILED : Auth Verdict FAIL
    PENDING_AUTH --> CANCELLED : Cancel Trade

    AUTH_PASSED --> ESCROW_FUNDED : Buyer Funds Escrow
    AUTH_PASSED --> EXPIRED : Funding Deadline Passed

    ESCROW_FUNDED --> SHIPPED : Seller Adds Tracking Number
    ESCROW_FUNDED --> REFUNDED_PRE_SHIP : Seller/Admin Refund

    SHIPPED --> DELIVERED : Buyer Confirms Delivery
    SHIPPED --> LOST_IN_TRANSIT : Delivery SLA Expired / Lost

    DELIVERED --> RELEASED : Buyer Releases Funds
    DELIVERED --> DISPUTED : Buyer Opens Dispute

    DISPUTED --> RELEASED : Admin Resolves for Seller
    DISPUTED --> REFUNDED_POST_DELIVERY : Admin Resolves for Buyer

    note right of RELEASED
        Happy Terminal State:
        Seller Payout Executed (93% Net)
        7% Commission Retained
    end note

    note right of AUTH_FAILED
        Unhappy Terminal States:
        No outgoing transitions allowed
    end note

    RELEASED --> [*]
    AUTH_FAILED --> [*]
    REFUNDED_PRE_SHIP --> [*]
    REFUNDED_POST_DELIVERY --> [*]
    EXPIRED --> [*]
    CANCELLED --> [*]
    LOST_IN_TRANSIT --> [*]
```

---

## 🗺️ 2. Detailed Path Breakdown

### 🟢 2.1 Happy Path Flow
```text
[DRAFT]
   │  (submitForAuth)
   ▼
[PENDING_AUTH]
   │  (recordAuthVerdict -> PASS)
   ▼
[AUTH_PASSED]
   │  (fundEscrow -> 100% Gross Amount + Idempotency Key)
   ▼
[ESCROW_FUNDED]
   │  (markShipped -> Tracking Number)
   ▼
[SHIPPED]
   │  (markDelivered)
   ▼
[DELIVERED]
   │  (release -> Seller Payout 93% Net / Platform 7% Commission)
   ▼
[RELEASED]  🏁 (Terminal)
```

---

### 🔴 2.2 Unhappy & Dispute Path Flows

1. **Authentication Failure**:
   `PENDING_AUTH` $\rightarrow$ `AUTH_FAILED` 🏁

2. **Buyer Funding Expiration**:
   `AUTH_PASSED` $\rightarrow$ `EXPIRED` 🏁

3. **Pre-Shipment Refund / Cancellation**:
   `ESCROW_FUNDED` $\rightarrow$ `REFUNDED_PRE_SHIP` 🏁

4. **Lost in Transit**:
   `SHIPPED` $\rightarrow$ `LOST_IN_TRANSIT` 🏁

5. **Dispute Resolution (Seller Victory)**:
   `DELIVERED` $\rightarrow$ `DISPUTED` $\rightarrow$ `RELEASED` 🏁 (Funds released to seller)

6. **Dispute Resolution (Buyer Victory)**:
   `DELIVERED` $\rightarrow$ `DISPUTED` $\rightarrow$ `REFUNDED_POST_DELIVERY` 🏁 (Funds returned to buyer)

---

## 📊 3. Transition Matrix & Trigger Actions

| Current State (`from`) | Allowed Target State (`to`) | Trigger Method / Action | Event Emitted |
| :--- | :--- | :--- | :--- |
| `DRAFT` | `PENDING_AUTH` | `submitForAuth()` | `TradeSubmittedForAuthEvent` |
| `DRAFT` | `CANCELLED` | `cancel()` | `TradeCancelledEvent` |
| `PENDING_AUTH` | `AUTH_PASSED` | `recordAuthVerdict('PASS')` | `AuthVerdictRecordedEvent` |
| `PENDING_AUTH` | `AUTH_FAILED` | `recordAuthVerdict('FAIL')` | `AuthVerdictRecordedEvent` |
| `PENDING_AUTH` | `CANCELLED` | `cancel()` | `TradeCancelledEvent` |
| `AUTH_PASSED` | `ESCROW_FUNDED` | `fundEscrow(amount)` | `EscrowFundedEvent` |
| `AUTH_PASSED` | `EXPIRED` | `expire()` | `TradeExpiredEvent` |
| `ESCROW_FUNDED` | `SHIPPED` | `markShipped(trackingNo)` | `TradeShippedEvent` |
| `ESCROW_FUNDED` | `REFUNDED_PRE_SHIP` | `refundPreShip()` | `TradeRefundedPreShipEvent` |
| `SHIPPED` | `DELIVERED` | `markDelivered()` | `TradeDeliveredEvent` |
| `SHIPPED` | `LOST_IN_TRANSIT` | `markLostInTransit()` | `TradeLostInTransitEvent` |
| `DELIVERED` | `RELEASED` | `release()` | `TradeReleasedEvent` |
| `DELIVERED` | `DISPUTED` | `dispute(reason)` | `TradeDisputedEvent` |
| `DISPUTED` | `RELEASED` | `resolveDispute('RELEASE')` | `TradeReleasedEvent` |
| `DISPUTED` | `REFUNDED_POST_DELIVERY` | `resolveDispute('REFUND')` | `TradeRefundedPostDeliveryEvent` |
| **Terminal States** (`RELEASED`, `AUTH_FAILED`, `REFUNDED_PRE_SHIP`, `REFUNDED_POST_DELIVERY`, `EXPIRED`, `CANCELLED`, `LOST_IN_TRANSIT`) | *(None)* | *(No transitions permitted)* | *(None)* |

---

## 🔐 4. Hard Business Invariants Enforced by State

1. **At Most One Active Trade per Watch**:
   Enforced at the database level by the partial unique index:
   ```sql
   CREATE UNIQUE INDEX trades_active_watch_key ON trades (watch_id)
   WHERE state NOT IN ('RELEASED', 'REFUNDED_PRE_SHIP', 'REFUNDED_POST_DELIVERY', 'AUTH_FAILED', 'EXPIRED', 'CANCELLED', 'LOST_IN_TRANSIT');
   ```
2. **Funds Release Invariant**:
   Funds can **only** be paid out to the seller when entering `RELEASED` from `ESCROW_FUNDED` (via `DELIVERED` or resolved `DISPUTED`).
3. **Fixed 7% Platform Commission**:
   $$\text{Commission} = \text{GrossPrice} \times 0.07$$
   $$\text{NetPayout} = \text{GrossPrice} \times 0.93$$
