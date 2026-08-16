# 🔄 State Management Architecture in AllChrono

## Overview

State management in **AllChrono** is split between the **Frontend (Next.js)** and the **Backend (NestJS + Prisma + PostgreSQL)**. The project avoids heavy, complex global state libraries (such as Redux or Event Sourcing) in favor of **Domain-Driven Design (DDD) aggregate roots** on the backend and **React Server Components (RSC) + TanStack Query (React Query) for server state + Zustand for client auth state** on the frontend.

---

## 1. Frontend State Management (`frontend/src/`)

```mermaid
flowchart TD
    subgraph FrontendState ["Frontend State Layers"]
        RSC["Next.js Server Components / RSC"] -->|URL Query Params page, status| CatalogPage["Catalogue Page"]
        ServerState["TanStack Query Cache"] -->|Queries: trades / trade / passport / watches| TradeHooks["useTrades / useTrade / usePassport / useWatches"]
        ServerState -->|Mutations: state transitions| MutHooks["useSubmitForAuth / useMarkShipped / useFundEscrow / useRelease / ..."]
        MutHooks -->|setQueryData + invalidate| ServerState
        AuthStore["Zustand auth store (allchrono-auth)"] -->|token / user| Header["Header / AuthStatus / RequireAuth"]
        AuthStore -->|token injected by api.request()| Api["lib/api.ts"]
        LocalState["React Component useState / useCallback"] -->|Transient Form & UI State| Forms["LoginForm / SellerDashboard / FundEscrowForm"]
    end
```

### Key Mechanisms:

1. **Zustand Auth Store (`frontend/src/store/auth-store.ts`)**:
   - Single source of truth for the session: `{ token, user }` with actions `setAuth`, `setUser`, `clear`.
   - Persisted to `localStorage` under the key `allchrono-auth` via the `persist` middleware (with an SSR-safe storage getter that falls back to a no-op in Node).
   - `resetAuthStore()` clears both memory and persisted storage (used by tests and logout flows).
   - Replaces the previous ad-hoc `allchrono.token` / `allchrono_user` keys, the module-level auth helpers in `lib/api.ts`, and the `window 'auth-change'` CustomEvent bus.

2. **TanStack Query (React Query v5) — Server State (`frontend/src/hooks/`)**:
   - All backend reads/writes go through typed hooks instead of scattered `useEffect` + `api.*` calls.
   - **Queries**: `useTrades` (`['trades']`), `useTrade` (`['trade', id]`), `usePassport` (`['passport', serial]`), `useWatches` (`['watches']`) — each enabled only while the auth store holds a token (auth-gated endpoints).
   - **Mutations**: `useSubmitForAuth`, `useMarkShipped`, `useFundEscrow`, `useRelease`, `useRefundPreShip`, `useMarkDelivered`, `useRefundPostDelivery`, `useDispute`, `useRecordAuthVerdict`, `useCreateTrade`, `useCreateWatch`. Each invalidates/updates the query cache via `useTradeCacheUpdater()` (`setQueryData(['trade', id])` + `invalidateQueries(['trades'])`), so dashboards reflect new state without manual refetch.
   - **Idempotent escrow funding**: the `409 Idempotency-Key conflict` retry logic lives inside `useFundEscrow`'s `mutationFn` (generate key → attempt → on 409 rotate key and retry), keeping the raw `api.fundEscrow` helper single-shot.
   - The provider (`frontend/src/providers.tsx`) configures one `QueryClient` per request (queries: `retry: 1`, `staleTime: 15s`, `refetchOnWindowFocus: false`; mutations: `retry: 0`).

3. **React Component Local State (`useState`, `useCallback`)**:
   - Used for transient component state such as form inputs, loading spinners, modal visibility, and client-side error notifications.
   - `useLogout` additionally calls `queryClient.clear()` so the query cache never leaks one session's data into the next.

4. **URL-Driven State (Next.js App Router RSC)**:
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
   - **Problem (before this refactor)**: `window.dispatchEvent(new CustomEvent('auth-change'))` worked for local tab events, but lacked automatic background refetching, caching, or multi-tab syncing.
   - **Implemented**: **TanStack Query (React Query)** now handles server-state caching, background refetching, and cache invalidation; **Zustand** owns the auth/client session state. Remaining limitation: the persisted session is still stored in `localStorage` (see item 1 above) and the Query Cache is not persisted across page reloads — acceptable for this scope.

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

