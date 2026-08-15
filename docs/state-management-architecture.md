# 🔄 State Management Architecture in AllChrono

## Overview

State management in **AllChrono** is split between the **Frontend (Next.js)** and the **Backend (NestJS + Prisma + PostgreSQL)**. The project avoids heavy, complex global state libraries (such as Redux or Event Sourcing) in favor of **Domain-Driven Design (DDD) aggregate roots** on the backend and **React Server Components (RSC) + lightweight event pub/sub** on the frontend.

---

## 1. Frontend State Management (`frontend/src/`)

```mermaid
flowchart TD
    subgraph Frontend State Layers
        RSC[Next.js Server Components / RSC] -->|URL Query Params page, status| CatalogPage[Catalogue Page]
        LocalState[React Component useState / useCallback] -->|Transient Form & UI State| Forms[LoginForm / SellerDashboard / FundEscrowForm]
        EventBus[Window Event Bus: auth-change / storage] -->|Reactive Auth Sync| Header[Header / AuthStatus / RequireAuth]
        LocalStorage[Browser LocalStorage] -->|Persisted Credentials| StorageData[allchrono_token / allchrono_user]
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
    subgraph Backend Domain State Layers
        AppService[TradeApplicationService] -->|Hydrates| Aggregate[Trade Aggregate Root]
        Aggregate -->|Validates Transition| Guard[TradeStateMachine Guard]
        Guard -->|Applies In-Memory Mutation| State[TradeState Enum: 14 Lifecycle States]
        State -->|Persists Atomically| DB[(PostgreSQL Database via Prisma)]
        AppService -->|Publishes Events| EventBus[NestJS EventEmitter2: trade.state.changed]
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
