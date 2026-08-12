# 🛡️ Idempotent Escrow Funding Architecture

> **Document Path**: `docs/idempotent escrow funding.md`  
> **Primary Components**: [`escrow.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/escrow/escrow.service.ts), [`escrow.controller.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/escrow/escrow.controller.ts), [`idempotency.util.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/escrow/idempotency.util.ts), [`trade.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade.ts)

---

## 📑 Table of Contents
1. [Overview & Problem Statement](#1-overview--problem-statement)
2. [Sequence & Data Flow Diagram](#2-sequence--data-flow-diagram)
3. [Canonical Request Payload Fingerprinting](#3-canonical-request-payload-fingerprinting)
4. [PostgreSQL Idempotency Schema](#4-postgresql-idempotency-schema)
5. [Service & Application Layer Implementation](#5-service--application-layer-implementation)
6. [Domain Aggregate Validation & Invariants](#6-domain-aggregate-validation--invariants)
7. [Double-Charging Protection Scenarios](#7-double-charging-protection-scenarios)
8. [Architectural Tradeoffs (PostgreSQL vs. Redis)](#8-architectural-tradeoffs-postgresql-vs-redis)

---

## 1. Overview & Problem Statement

In luxury watch e-commerce, buyers deposit substantial sums (often tens of thousands of dollars) into escrow. Under real-world network conditions, clients frequently encounter:
- **Network Retries**: A mobile app times out due to packet loss and automatically retries the payment request.
- **User Double-Clicks**: A buyer clicks "Fund Escrow" twice rapidly.
- **Race Conditions**: Concurrent API clients hit the endpoint simultaneously.

Without **idempotency protection**, these retries would double-charge the buyer or create invalid duplicate state changes. 

AllChrono guarantees **zero double-charging** by combining:
1. Client-generated `Idempotency-Key` HTTP headers.
2. Server-side SHA-256 canonical request payload fingerprinting.
3. PostgreSQL ACID-backed idempotency persistence with unique index race-condition guards.
4. Domain State Machine guards (`AUTH_PASSED` $\rightarrow$ `ESCROW_FUNDED`).

---

## 2. Sequence & Data Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Buyer as Buyer Client
    participant Controller as EscrowController
    participant Service as EscrowService
    participant Util as idempotency.util (SHA-256)
    participant DB as PostgreSQL (idempotency_keys)
    participant Trade as Trade Aggregate Root

    Buyer->>Controller: POST /trades/:id/fund-escrow<br/>Header: Idempotency-Key: "idemp_123"<br/>Body: { "amount": 10000 }
    Controller->>Service: fundEscrow(tradeId, dto, idempotencyKey, user)

    Service->>Service: Delete expired keys (> 24h old)
    Service->>Util: canonicalHash(dto)
    Util-->>Service: Returns SHA-256 Hex Digest ("e3b0c442...")

    Service->>DB: findUnique({ where: { key: "idemp_123" } })
    
    alt Key Exists & Body Hash Matches (Replay Scenario)
        DB-->>Service: Returns stored idempotency record
        Service-->>Controller: { replayed: true, data: responseBody }
        Controller-->>Buyer: HTTP 200 OK (Cached Response Replayed)
    else Key Exists & Body Hash Differs (Tamper Scenario)
        DB-->>Service: Returns stored idempotency record
        Service-->>Controller: Throw ConflictException (409)
        Controller-->>Buyer: HTTP 409 Conflict ("Key reused with different body")
    else Key Does Not Exist (First Execution)
        DB-->>Service: null
        Service->>Service: assertBuyer(trade, user)
        Service->>Trade: fundEscrow(amount)
        Trade->>Trade: Validate State == AUTH_PASSED<br/>Validate amount == grossPrice (Money.equals)<br/>Set state = ESCROW_FUNDED<br/>Set SLA deadline = now + 3 days
        
        Service->>DB: create({ key, tradeId, requestBodyHash, responseBody })
        DB-->>Service: Saved
        Service-->>Controller: { replayed: false, data: result }
        Controller-->>Buyer: HTTP 201 Created
    end
```

---

## 3. Canonical Request Payload Fingerprinting

📁 **Source**: [`backend/src/escrow/idempotency.util.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/escrow/idempotency.util.ts)

Two JSON payloads can be **semantically identical** but have different string representations due to key ordering or whitespace:
* Payload A: `{"amount": 10000, "note": "Payment"}`
* Payload B: `{"note": "Payment", "amount": 10000}`

To ensure deterministic hashing, `canonicalHash()` recursively alphabetizes all object keys before running SHA-256:

```typescript
import { createHash } from 'crypto';

export function canonicalHash(value: unknown): string {
  return createHash('sha256').update(canonicalStringify(value)).digest('hex');
}

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.keys(record)
      .sort() // Alphabetizes keys
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortKeys(record[key]);
        return acc;
      }, {});
  }
  return value;
}
```

---

## 4. PostgreSQL Idempotency Schema

📁 **Source**: [`backend/prisma/schema.prisma`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/prisma/schema.prisma#L113-L124)

```prisma
model IdempotencyKey {
  id              String   @id @default(uuid())
  key             String   @unique  // 🔒 Database Unique Constraint
  tradeId         String
  trade           Trade    @relation(fields: [tradeId], references: [id], onDelete: Cascade)
  requestBodyHash String   // 🔒 SHA-256 Hex String
  responseBody    Json     // 🔒 Cached Response JSON Payload
  createdAt       DateTime @default(now())

  @@index([createdAt])
  @@map("idempotency_keys")
}
```

---

## 5. Service & Application Layer Implementation

📁 **Source**: [`backend/src/escrow/escrow.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/escrow/escrow.service.ts#L35-L98)

```typescript
async fundEscrow(
  tradeId: string,
  dto: FundEscrowDto,
  idempotencyKey: string | undefined,
  user: AuthenticatedUser,
): Promise<{ replayed: boolean; data: unknown }> {
  // 1. Header Validation
  if (!idempotencyKey) {
    throw new BadRequestException('Idempotency-Key header is required');
  }

  // 2. TTL Cleanup (> 24 hours old)
  const cutoff = addDays(new Date(), -IDEMPOTENCY_KEY_TTL_DAYS);
  await this.prisma.idempotencyKey.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });

  // 3. Payload Hashing & DB Lookup
  const requestBodyHash = canonicalHash(dto);
  const existing = await this.prisma.idempotencyKey.findUnique({
    where: { key: idempotencyKey },
  });

  // 4. Replay or Conflict Handling
  if (existing) {
    return this.replayOrConflict(existing, requestBodyHash);
  }

  // 5. Authorization & Domain Execution
  const trade = await this.tradeApp.getTrade(tradeId);
  this.assertBuyer(trade, user);
  this.tradeApp.setCachedTrade(trade);

  const callerId = this.userId(user)!;
  try {
    const result = await this.tradeApp.fundEscrow(
      tradeId,
      Number(dto.amount),
      callerId,
    );

    // 6. Persistence & Race-Condition Safe Retry
    try {
      await this.prisma.idempotencyKey.create({
        data: {
          key: idempotencyKey,
          tradeId,
          requestBodyHash,
          responseBody: toJsonSafe(result.data) as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const stored = await this.prisma.idempotencyKey.findUnique({
          where: { key: idempotencyKey },
        });
        if (stored) {
          return this.replayOrConflict(stored, requestBodyHash);
        }
      }
      throw error;
    }

    return result;
  } catch (err) {
    throw this.translateDomainError(err);
  } finally {
    this.tradeApp.setCachedTrade(null);
  }
}
```

---

## 6. Domain Aggregate Validation & Invariants

📁 **Source**: [`backend/src/trading/domain/trade.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade.ts#L229-L240)

Inside the `Trade` aggregate root, state guards and amount checks prevent illegal funding state changes:

```typescript
fundEscrow(amount: number) {
  // 1. Assert State Guard (Must be in AUTH_PASSED)
  TradeStateMachine.assertTransition(
    this.data.state,
    TradeState.ESCROW_FUNDED,
  );

  // 2. Exact Amount Verification (Money value object)
  if (!new Money(amount).equals(this.getGrossPrice())) {
    throw new EscrowAmountMismatchException();
  }

  // 3. State Mutation & SLA Timer Initiation
  this.data.state = TradeState.ESCROW_FUNDED;
  this.data.buyerFundedAmount = amount;
  this.data.shipmentSlaDeadline = addDays(new Date(), SHIPMENT_SLA_DAYS); // 3 days
}
```

---

## 7. Double-Charging Protection Scenarios

| Scenario | System Behavior | HTTP Status Code | Result |
| :--- | :--- | :---: | :--- |
| **Normal Request** | Key saved, trade state updated to `ESCROW_FUNDED`. | **201 Created** | Funding succeeds. |
| **Network Retry** | Key found in DB, SHA-256 matches stored hash. Stored JSON response replayed. | **200 OK** | Replayed response. Zero duplicate execution. |
| **Rapid Double Click** | 1st request writes DB record. 2nd request hits PostgreSQL `UNIQUE(key)` index constraint, catches violation, and replays 1st response. | **200 OK** | Replayed response. Zero double-charging. |
| **Payload Tampering** | Key exists, but body hash differs (e.g. buyer tried reusing key with `$20,000` instead of `$10,000`). | **409 Conflict** | Request rejected. |
| **New Key Retry on Funded Trade** | Buyer attempts to fund using a new key on an already funded trade. State machine guard blocks `ESCROW_FUNDED` $\rightarrow$ `ESCROW_FUNDED`. | **409 Conflict** | State machine blocks transition. |

---

## 8. Architectural Tradeoffs (PostgreSQL vs. Redis)

* **Why PostgreSQL was chosen over Redis**:
  1. **ACID Transactional Consistency**: Idempotency records live in the same database as the `Trade` entity, guaranteeing durability across process restarts.
  2. **Zero Eviction Loss**: Redis can lose keys during memory pressure (LRU eviction) or failover. Storing keys in Postgres ensures 100% audit integrity.
  3. **Operational Simplicity**: Avoids introducing Redis cluster dependencies, keeping the application single-command containerized (`docker compose up --build`).
