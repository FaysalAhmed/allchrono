# 🔄 State Management Architecture in AllChrono

## Overview

State management in **AllChrono** is split between the **Frontend (Next.js)** and the **Backend (NestJS + Prisma + PostgreSQL)**. The project avoids heavy, complex global state libraries (such as Redux or Event Sourcing) in favor of **Domain-Driven Design (DDD) aggregate roots** on the backend and **React Server Components (RSC) + lightweight event pub/sub** on the frontend.

---

## 1. Frontend State Management (`frontend/src/`)

```mermaid
flowchart TD
    subgraph FrontendState ["Frontend State Layers"]
        RSC["Next.js Server Components / RSC"] -->|URL Query Params page, status| CatalogPage["Catalogue Page"]
        LocalState["React Component useState / useCallback"] -->|Transient Form & UI State| Forms["LoginForm / SellerDashboard / FundEscrowForm"]
        EventBus["Window Event Bus: auth-change / storage"] -->|Reactive Auth Sync| Header["Header / AuthStatus / RequireAuth"]
        LocalStorage["Browser LocalStorage"] -->|Persisted Credentials| StorageData["allchrono_token / allchrono_user"]
    end
```

### Key Mechanisms:

1. **Lightweight Custom Auth Event Bus**:
   - Authentication tokens and user metadata are stored in `localStorage` (`allchrono_token`, `allchrono_user`).
   - Rather than pulling in Redux or Zustand, [`lib/api.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/lib/api.ts#L235-L244) uses a native zero-dependency Event Bus (`window.dispatchEvent(new CustomEvent('auth-change'))`).
   - Components like [`Header`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/Header.tsx), [`AuthStatus`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/AuthStatus.tsx), and [`RequireAuth`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/RequireAuth.tsx) subscribe to `onAuthChange` to reactively re-render UI state upon login/logout.

2. **React Component Local State (`useState`, `useCallback`)**:
   - Used for transient component state such as form inputs, loading spinners, modal visibility, and client-side error notifications.

3. **URL-Driven State (Next.js App Router RSC)**:
   - Pagination (`?page=2`) and catalog filters (`?status=AVAILABLE`) are driven by Next.js Server Component `searchParams`, keeping URL deep-linking SEO-compliant without client state synchronization overhead.

---

## 2. Backend State Management (`backend/src/`)

```mermaid
flowchart TD
    subgraph BackendDomain ["Backend Domain State Layers"]
        AppService["TradeApplicationService"] -->|Hydrates| Aggregate["Trade Aggregate Root"]
        Aggregate -->|Validates Transition| Guard["TradeStateMachine Guard"]
        Guard -->|Applies In-Memory Mutation| State["TradeState Enum: 14 Lifecycle States"]
        State -->|Persists Atomically| DB[("PostgreSQL Database via Prisma")]
        AppService -->|Publishes Events| EventBus["NestJS EventEmitter2: trade.state.changed"]
    end
```

### Key Mechanisms:

1. **Domain Aggregate Root ([`Trade.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade.ts))**:
   - Encapsulates the 14 lifecycle states (`DRAFT`, `PENDING_AUTH`, `AUTH_PASSED`, `ESCROW_FUNDED`, `SHIPPED`, `DELIVERED`, `RELEASED`, etc.).
   - All state transitions occur synchronously via aggregate methods (`submitForAuth()`, `markShipped()`, `markDelivered()`, `dispute()`, `release()`, `fundEscrow()`).

2. **Transition Invariant Guard ([`TradeStateMachine.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade-state-machine.ts))**:
   - Enforces valid transition paths using an explicit matrix before state mutation. Invalid state transitions throw domain exceptions, preventing corrupted domain states.

3. **PostgreSQL Relational Persistence**:
   - Aggregate changes are persisted atomically to PostgreSQL using Prisma ORM transactions (`prisma.trade.update`).

4. **Append-Only Cryptographic Passport Ledger ([`ledger_entries`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/prisma/schema.prisma#L169-L192))**:
   - Watch lifecycle history is managed as an append-only SHA-256 hash chain (`prev_hash` $\rightarrow$ `this_hash`), enforced immutably at the database tier via PostgreSQL triggers (`trg_ledger_entries_append_only`).

5. **Asynchronous Module Event Bus (`@nestjs/event-emitter`)**:
   - Emits internal domain events (`trade.state.changed`, `trade.funded`, `trade.shipped`) to decouple notifications, logging, and audit triggers across NestJS modules.

---

## 3. Limitations & Production Solutions

### A. Frontend Limitations & Solutions

1. **`localStorage` XSS Vulnerability**:
   - **Problem**: Tokens stored in `localStorage` are vulnerable to XSS script injection.
   - **Solution**: Replace `localStorage` token storage with **HTTP-Only, SameSite=Strict cookies**. JavaScript code cannot read HTTP-only cookies, eliminating XSS token theft.

2. **No Edge Middleware Server-Side Route Guarding**:
   - **Problem**: Client-side `RequireAuth` checks `localStorage` after JS hydrates in the browser, creating potential content flashes.
   - **Solution**: Implement **Next.js Edge Middleware (`middleware.ts`)** to read HTTP-only cookies on every request at the edge layer and perform server-side redirects before HTML reaches the browser.

3. **Window Event Bus Scalability**:
   - **Problem**: `window.dispatchEvent(new CustomEvent('auth-change'))` works for local tab events, but lacks automatic background refetching, caching, or multi-tab syncing.
   - **Solution**: Introduce **TanStack Query (React Query)** or **SWR** for server-state caching and invalidation, combined with **Zustand** for client UI state.

---

### B. Backend Limitations & Solutions

1. **In-Process Single-Instance Event Emitter**:
   - **Problem**: NestJS `EventEmitter2` broadcasts events in Node.js process memory. If the process crashes or scales horizontally across 10 pods, events cannot cross container boundaries and risk being lost during server crashes.
   - **Solution**: Implement the **Transactional Outbox Pattern** alongside an external message broker (**Apache Kafka** or **BullMQ on Redis**). Write domain events to an `outbox_events` table inside the Prisma transaction, then asynchronous worker services publish them reliably to Kafka.

2. **In-Memory Aggregate Hydration Overhead**:
   - **Problem**: Fetching full relational joins (`TRADE_INCLUDE`) to hydrate the aggregate root on every state action becomes expensive as dataset size grows.
   - **Solution**: Implement **CQRS (Command Query Responsibility Segregation)** — use lightweight entity queries for state transitions (Commands) and read-optimized cached projections for API responses (Queries).

---

## 4. Deep-Dive: Command Query Responsibility Segregation (CQRS) Architecture

### A. What is CQRS?

**Command Query Responsibility Segregation (CQRS)** is an architectural pattern that strictly separates state-mutating operations (**Commands**) from data-fetching operations (**Queries**).

```mermaid
flowchart TD
    Client["Client Request"] --> Router{"Request Type"}
    
    subgraph CmdPath ["Command Path (Write / Mutate)"]
        Router -->|POST / PUT / DELETE| Cmd["Command: e.g. FundEscrowCommand"]
        Cmd --> CmdHandler["Command Handler"]
        CmdHandler --> AggRoot["Trade Aggregate Root"]
        AggRoot --> StateGuard["TradeStateMachine Guard"]
        StateGuard --> DBPrimary[("PostgreSQL Primary DB")]
        CmdHandler --> Outbox["Outbox Event Bus / Kafka"]
    end
    
    subgraph QryPath ["Query Path (Read / Project)"]
        Router -->|GET| Qry["Query: e.g. GetSellerTradeProjectionQuery"]
        Qry --> QryHandler["Query Handler"]
        QryHandler --> RoleMask["Role-Based Projection Formatter"]
        QryHandler --> RedisCache[("Redis Read Cache / Read Replicas")]
        RedisCache --> ClientResp["Role-Masked Projection Response"]
    end
    
    Outbox -.->|Async Update| RedisCache
```

---

### B. Command Path (Write Side) vs. Query Path (Read Side)

| Aspect | Command Path (Write Side) | Query Path (Read Side) |
|---|---|---|
| **Goal** | Enforce business rules & state invariants | Fast, role-masked data retrieval |
| **Model** | [`Trade`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade.ts) Aggregate Root | [`formatTradeProjection()`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade-projection.ts) Role Views |
| **Input** | `FundEscrowCommand`, `MarkShippedCommand` | `GetTradeQuery(tradeId, callerId)` |
| **Validation** | `TradeStateMachine.assertTransition()` | Role authorization guards |
| **Data Fetching** | Minimal DB query (ID + State + Amounts) | Pre-computed DTO or Redis cache |
| **Side Effects** | Database mutation + Domain Events | Zero side-effects (Pure Read) |

---

### C. Code Example: Segregating Command & Query

#### 1. Command Side Example (Write Path)
Commands are lightweight DTOs containing intent. The handler loads only the essential fields needed for aggregate invariant validation:

```typescript
// backend/src/trading/commands/mark-shipped.command.ts
export class MarkTradeShippedCommand {
  constructor(
    public readonly tradeId: string,
    public readonly trackingNumber: string,
    public readonly sellerId: string,
  ) {}
}

// Command Handler: Only loads minimal trade aggregate, validates, and persists
@CommandHandler(MarkTradeShippedCommand)
export class MarkTradeShippedHandler {
  constructor(private readonly prisma: PrismaService, private readonly events: EventBus) {}

  async execute(command: MarkTradeShippedCommand) {
    const record = await this.prisma.trade.findUniqueOrThrow({
      where: { id: command.tradeId },
      select: { id: true, state: true, sellerId: true, watchId: true },
    });

    const aggregate = Trade.fromRecord(record as any);
    aggregate.markShipped(command.trackingNumber); // Validates transition guard

    await this.prisma.trade.update({
      where: { id: command.tradeId },
      data: {
        state: aggregate.getState(),
        trackingNumber: aggregate.getTrackingNumber(),
        shippedAt: aggregate.getShippedAt(),
      },
    });

    this.events.publish(new TradeShippedEvent(command.tradeId, command.trackingNumber));
  }
}
```

#### 2. Query Side Example (Read Path)
Queries bypass aggregate hydration entirely. They fetch pre-formatted views directly from read replicas or Redis:

```typescript
// backend/src/trading/queries/get-trade-projection.query.ts
export class GetTradeProjectionQuery {
  constructor(
    public readonly tradeId: string,
    public readonly callerId?: string,
    public readonly asAdmin = false,
  ) {}
}

@QueryHandler(GetTradeProjectionQuery)
export class GetTradeProjectionHandler {
  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}

  async execute(query: GetTradeProjectionQuery) {
    // 1. Try O(1) Redis read cache hit
    const cacheKey = `trade:projection:${query.tradeId}:${query.callerId ?? 'anon'}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    // 2. Query read replica directly with role-masked SELECT
    const trade = await this.prisma.trade.findUniqueOrThrow({
      where: { id: query.tradeId },
      include: TRADE_INCLUDE,
    });

    const projection = formatTradeProjection(trade, query.callerId, query.asAdmin);
    await this.redis.set(cacheKey, JSON.stringify(projection), 'EX', 300);

    return projection;
  }
}
```

---

### D. Why CQRS Excels in AllChrono

1. **Payment Isolation by Design**:
   The spec mandates that neither the buyer nor seller sees the other party's payment details. CQRS guarantees that Query handlers project role-masked views (`SELLER` projection vs `BUYER` projection) without risk of leaking sensitive aggregate data.

2. **Independent Scaling**:
   Read traffic (`GET /watches`, `GET /passport/*`) outnumbers write operations (`POST /trades/*`) by 100:1. CQRS allows scaling Query handlers on Read Replicas/Redis caches while keeping Command handlers isolated on PostgreSQL Primary.

