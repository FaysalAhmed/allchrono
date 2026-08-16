# 🤝 Trade `createDraft` Function Technical Documentation

## Overview

The `createDraft` function initializes a new trade aggregate in the initial `DRAFT` state of the trade state machine. It exists at two layers:

1. **Domain Layer**: [`Trade.createDraft()`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade.ts#L63-L91) — Factory method on the `Trade` aggregate root.
2. **Application Layer**: [`TradeApplicationService.createDraft()`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/trade-application.service.ts#L103-L142) — Use case orchestrator in NestJS.

---

## 1. Responsibilities & Flow

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Service as TradeApplicationService
    participant Domain as Trade Aggregate Root
    participant DB as Postgres (Prisma)
    participant Bus as EventEmitter

    Client->>Service: createDraft({ watchId, sellerId, buyerId, grossPrice })
    Service->>Domain: Trade.createDraft(params)
    Note over Domain: 1. State set to DRAFT<br/>2. 7% commission calculated<br/>3. Net payout calculated
    Domain-->>Service: Trade Aggregate Instance
    Service->>DB: prisma.trade.create(...) with TRADE_INCLUDE
    DB-->>Service: Persisted Trade Record
    Service->>Bus: emit('trade.created', TradeCreatedEvent)
    Service-->>Client: Trade Record with Relations
```

---

## 2. Key Actions Performed by `createDraft`

### A. Initializing State Machine Entry Point
Sets the trade lifecycle state to `TradeState.DRAFT`. This is the mandatory entry point for the trade state machine:
$$\text{DRAFT} \rightarrow \text{PENDING\_AUTH} \rightarrow \text{AUTH\_PASSED} \rightarrow \text{ESCROW\_FUNDED} \rightarrow \text{SHIPPED} \rightarrow \text{DELIVERED} \rightarrow \text{RELEASED}$$

### B. Financial Calculations (7% Commission Invariant)
Calculates denormalized monetary fields using the `Money` value object to guarantee zero floating-point rounding errors:
- **Gross Price**: Total purchase price of the watch (`grossPrice`).
- **Commission**: Fixed platform fee of **7%** ($\text{grossPrice} \times 0.07$).
- **Net Payout**: Amount owed to seller upon payout release ($\text{grossPrice} - \text{commission}$).

### C. Default Null Lifecycle States
Initializes runtime tracking fields to `null`:
- `buyerFundedAmount = null`
- `trackingNumber = null`
- `disputeReason = null`
- `shipmentSlaDeadline = null`
- `disputeDeadline = null`
- `shippedAt = null`, `deliveredAt = null`, `releasedAt = null`

### D. Event Emission
Publishes the `'trade.created'` domain event via `eventEmitter.emit()` carrying `TradeCreatedEvent(tradeId, sellerId, buyerId, watchId, grossPrice)` to notify listeners asynchronously.
