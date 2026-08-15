# 🏛️ Domain-Driven Design: `Trade` Aggregate Root Pattern

## Overview

In Domain-Driven Design (DDD), an **Aggregate** is a cluster of domain objects (Entities and Value Objects) bound together by a root entity called the **Aggregate Root**. The Aggregate Root acts as the sole gateway for external callers to interact with the aggregate, enforcing invariants, business rules, and state consistency.

In **AllChrono**, [`Trade`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade.ts#L56-L245) serves as the primary Aggregate Root for the entire trading bounded context.

---

## 1. Core Principles of `Trade` as an Aggregate Root

```mermaid
classDiagram
    class Trade {
        <<Aggregate Root>>
        -TradeData data
        +createDraft(params) Trade
        +fromRecord(record) Trade
        +submitForAuth()
        +recordAuthVerdict(verdict) TradeState
        +fundEscrow(amount)
        +markShipped(trackingNumber)
        +markDelivered()
        +dispute(reason)
        +release()
        +refundPreShip()
        +refundPostDelivery()
    }

    class Money {
        <<Value Object>>
        +amount: number
        +times(factor) Money
        +minus(other) Money
        +equals(other) boolean
    }

    class TradeStateMachine {
        <<Domain Service Guard>>
        +assertTransition(from, to)
    }

    Trade --> Money : encapsulates financial calculations
    Trade --> TradeStateMachine : validates invariants before mutation
```

### Key Pillars

1. **Single Point of Mutation**:
   External callers (`TradeApplicationService`, `EscrowService`) cannot directly mutate trade fields in database tables. All state changes must pass through domain methods on the `Trade` instance (e.g. `aggregate.markShipped()`, `aggregate.fundEscrow()`).

2. **Invariant & State Guard Enforcement**:
   Every state transition method inside `Trade` invokes `TradeStateMachine.assertTransition(from, to)` before applying state mutations. If an invalid transition is attempted (e.g., jumping from `DRAFT` to `SHIPPED`), the aggregate throws an `InvalidTradeTransitionException`, ensuring the aggregate never enters an inconsistent state.

3. **Atomic Coordinated Side-Effects**:
   Aggregate methods update dependent fields synchronously in memory:
   - **`markShipped(trackingNumber)`**: Updates state to `SHIPPED`, records `shippedAt = now()`, sets `trackingNumber`, and computes `shipmentSlaDeadline = now() + 3 days`.
   - **`markDelivered()`**: Updates state to `DELIVERED`, records `deliveredAt = now()`, and computes `disputeDeadline = now() + 14 days`.
   - **`fundEscrow(amount)`**: Validates exact money match (`Money(amount).equals(this.getGrossPrice())`), sets `state = ESCROW_FUNDED`, records `buyerFundedAmount`, and sets SLA deadline.

4. **Encapsulation of Value Objects & Financial Calculations**:
   `Trade` encapsulates financial calculations using the immutable [`Money`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/money.ts) Value Object. Upon creation (`Trade.createDraft`), it automatically calculates:
   - **Gross Price**: Total agreed watch price.
   - **Commission**: Fixed 7% platform fee ($Gross \times 0.07$).
   - **Net Payout**: 93% remaining payout for the seller ($Gross - Commission$).

5. **Persistence & Consistency Isolation**:
   The application layer persists the `Trade` aggregate root as a single atomic unit to PostgreSQL (`prisma.trade.update`). If an operation fails during application execution, the entire transaction rolls back cleanly without partial corruption.
