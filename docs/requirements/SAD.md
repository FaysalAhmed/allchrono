# System Architecture Document (SAD)

## AllChrono — Verified Trade Pipeline

**Document Version:** 1.0
**Date:** 2026-08-04

---

## 1. Architecture Overview

The AllChrono Verified Trade Pipeline is a two-surface application consisting of:
- **Backend:** NestJS with PostgreSQL for persistence
- **Frontend:** Next.js 14+ with App Router, React 18+, TypeScript

The architecture follows Domain-Driven Design (DDD) principles with bounded contexts mapped to NestJS modules. The system is designed around a transactional spine — the Trade aggregate — that moves through a strictly defined state machine with hard invariants enforced at the domain level.

---

## 2. High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Next.js 14+ App Router               │
│  ┌─────────────────┐  ┌─────────────────────────────┐  │
│  │ Seller Console   │  │ Buyer Checkout              │  │
│  │ (Authenticated)  │  │ (Public + Authenticated)    │  │
│  └────────┬─────────┘  └──────────────┬──────────────┘  │
│           │                           │                   │
└───────────┼───────────────────────────┼───────────────────┘
            │                           │
            ▼                           ▼
┌─────────────────────────────────────────────────────────┐
│              NestJS Backend API                         │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│  │ trading  │ │ watches  │ │ passport │ │ escrow   │  │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │
│  ┌──────────────────┐  ┌─────────────────────────────┐  │
│  │ authentication   │  │ identity (JWT, roles)       │  │
│  └──────────────────┘  └─────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
            │
            ▼
┌─────────────────────────────────────────────────────────┐
│              PostgreSQL Database                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│  │ trades   │ │ watches  │ │ passport │ │ users    │  │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │
│  ┌──────────┐ ┌──────────┐                              │
│  │ ledger   │ │ auth     │                              │
│  └──────────┘ └──────────┘                              │
└─────────────────────────────────────────────────────────┘
```

---

## 3. Module Structure

### 3.1 Backend Modules (NestJS)

| Module | Responsibility |
|--------|---------------|
| `trading` | Trade aggregate, state transitions, commission calculation (7% fixed) |
| `watches` | Watch CRUD, listings, link to current Passport |
| `passport` | Append-only ledger, chain integrity verification, public lookup endpoint |
| `authentication` | Stub admin endpoint for auth verdicts (PASS/FAIL/INCONCLUSIVE) |
| `escrow` | Funding, holding, releasing, refunding; idempotency key handling |
| `identity` | User management, JWT issuance, role guards (BUYER, SELLER, AUTHENTICATOR, ADMIN) |

### 3.2 Frontend Surfaces

| Surface | Authentication | Key Features |
|---------|---------------|--------------|
| Seller Console | Required | Dashboard, create-listing flow, trade detail with seller projection |
| Buyer Checkout | Required for purchase; public for browse | SEO-correct catalogue, server-rendered watch detail, checkout flow with idempotency |

---

## 4. Technology Stack

| Layer | Technology | Justification |
|-------|-----------|---------------|
| Backend Framework | NestJS | Opinionated Node.js framework with strong DI, module system, and guard/interceptor support |
| Database | PostgreSQL | Relational store with strong transactional guarantees for the Trade aggregate |
| ORM | TypeORM / Prisma / MikroORM | Developer choice; justified in ADR |
| Frontend Framework | Next.js 14+ (App Router) | Required by spec; supports RSC, server actions, and SEO |
| Language | TypeScript | Type safety across full stack |
| Auth | JWT | Stateless, role-based auth with guards |
| UI | Tailwind + shadcn/ui (or equivalent) | Utility-first CSS with accessible component primitives |
| Testing | Jest/Vitest + Supertest/Playwright | Unit and integration testing |
| Infrastructure | Docker Compose | Sufficient for the exercise scope |

---

## 5. Key Architectural Decisions

### 5.1 Trade as Aggregate Root

The Trade is the transactional aggregate root. All state transitions flow through it, and invariants are enforced within the domain layer rather than scattered across controllers. This ensures that no invalid state can be persisted.

### 5.2 Append-Only Passport Ledger

The Passport uses an append-only Postgres table with a cryptographic hash chain. Each row's `prev_hash` equals the SHA-256 of the previous row's canonical JSON form. This provides tamper-evidence without requiring a real blockchain.

### 5.3 Idempotency at the Escrow Layer

The escrow-funding endpoint uses a buyer-supplied idempotency key. The key is stored with the transaction result, so retries with the same key return the original result. Retries with a different body and the same key return 409.

### 5.4 Role-Based Projections

Buyer and Seller see different projections of the same Trade. This is enforced at the API layer: `GET /trades/:id` returns a projection based on the caller's role. This ensures neither party sees the other's payment instrument details.

### 5.5 Server Components for Public Pages

The public catalogue and watch detail pages use React Server Components (RSC) for SEO correctness and performance. Client-side interactivity is limited to authenticated, stateful interactions (checkout, dispute).

---

## 6. Deployment

The system runs via `docker-compose up`, which brings up:
- PostgreSQL database
- NestJS backend
- Next.js frontend

The README includes the single command to take a reviewer from clone to running app.