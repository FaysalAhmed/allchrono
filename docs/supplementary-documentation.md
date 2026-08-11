# AllChrono — Supplementary Technical Documentation

This document consolidates all supplementary project specifications, user guides, software architecture documents (SAD), software requirement specifications (SRS), database diagrams, and system reference manuals for the **AllChrono** luxury watch trading platform.

---

## 📋 Table of Contents

- [1. User Guide](#1-user-guide)
  - [1.1 Overview & Prerequisites](#11-overview--prerequisites)
  - [1.2 Quick Start & Docker Deployment](#12-quick-start--docker-deployment)
  - [1.3 Seed Demo Data & Credentials](#13-seed-demo-data--credentials)
  - [1.4 Database & Migrations](#14-database--migrations)
  - [1.5 Testing Commands](#15-testing-commands)
  - [1.6 Troubleshooting & Direct DB Access](#16-troubleshooting--direct-db-access)
  - [1.7 UI Surface Walkthrough](#17-ui-surface-walkthrough)
- [2. Database Architecture & ER Diagram](#2-database-architecture--er-diagram)
  - [2.1 ER Diagram](#21-er-diagram)
  - [2.2 Enforced Invariants & Cascades](#22-enforced-invariants--cascades)
- [3. Passport Ledger Subsystem Deep Dive](#3-passport-ledger-subsystem-deep-dive)
  - [3.1 Domain Model & Entry Types](#31-domain-model--entry-types)
  - [3.2 SHA-256 Hash Chain & Canonicalization](#32-sha-256-hash-chain--canonicalization)
  - [3.3 Append Flow (Write Path)](#33-append-flow-write-path)
  - [3.4 Read & Chain Verification Algorithm](#34-read--chain-verification-algorithm)
  - [3.5 Sequence & Flow Diagrams](#35-sequence--flow-diagrams)
- [4. Software Architecture Document (SAD)](#4-software-architecture-document-sad)
  - [4.1 Architecture Overview](#41-architecture-overview)
  - [4.2 Bounded Contexts & Module Ownership](#42-bounded-contexts--module-ownership)
  - [4.3 Security & Role-Based Access Control (RBAC)](#43-security--role-based-access-control-rbac)
- [5. Software Requirements Specification (SRS)](#5-software-requirements-specification-srs)
  - [5.1 Functional Requirements](#51-functional-requirements)
  - [5.2 Non-Functional Requirements & Performance SLAs](#52-non-functional-requirements--performance-slas)
- [6. Trade State Machine Specification](#6-trade-state-machine-specification)
  - [6.1 Lifecycle States (14 States)](#61-lifecycle-states-14-states)
  - [6.2 Transition Rules & Invariants](#62-transition-rules--invariants)
- [7. Complete API Specification](#7-complete-api-specification)
  - [7.1 Authentication & User Endpoints](#71-authentication--user-endpoints)
  - [7.2 Watches & Catalogue Endpoints](#72-watches--catalogue-endpoints)
  - [7.3 Trading & Escrow Endpoints](#73-trading--escrow-endpoints)
  - [7.4 Passport Public Endpoint](#74-passport-public-endpoint)
- [8. User Stories & Acceptance Criteria](#8-user-stories--acceptance-criteria)
  - [8.1 Seller User Stories](#81-seller-user-stories)
  - [8.2 Buyer User Stories](#82-buyer-user-stories)
  - [8.3 Authenticator User Stories](#83-authenticator-user-stories)
- [9. Project Management Tasklist & Roadmap](#9-project-management-tasklist--roadmap)

---

## 1. User Guide

### 1.1 Overview & Prerequisites
AllChrono provides trusted infrastructure for the secondary luxury watch market, featuring a regulated escrow pipeline, authentication verification, and an append-only cryptographic watch passport ledger.

**Prerequisites:**
* Docker & Docker Compose installed and running
* Host Ports Available: `3000` (Next.js Frontend), `3001` (NestJS Backend API), `5432` (PostgreSQL Database)

### 1.2 Quick Start & Docker Deployment
From the repository root directory:

```bash
# Build images and start containers
docker compose up --build -d

# Check running status
docker compose ps
```

* **Frontend Surface**: http://localhost:3000
* **Backend API**: http://localhost:3001
* **PostgreSQL Database**: `localhost:5432` (`allchrono`/`allchrono`)

### 1.3 Seed Demo Data & Credentials
Populate the database with pre-configured demo users (**1 Seller**, **1 Buyer**, **1 Authenticator**) and **3 Watches** in different lifecycle states:

```bash
docker compose exec backend npm run seed
```

**Seeded Demo Credentials:**
| Role | Email | Password |
|---|---|---|
| **Seller** | `seller@allchrono.dev` | `password123` |
| **Buyer** | `buyer@allchrono.dev` | `password123` |
| **Authenticator** | `authenticator@allchrono.dev` | `password123` |

### 1.4 Database & Migrations
The backend uses Prisma + PostgreSQL. Migrations live in `backend/prisma/migrations`.
Apply migrations:
```bash
docker compose exec backend npx prisma migrate deploy
```
Regenerate Prisma client:
```bash
docker compose exec backend npx prisma generate
```

### 1.5 Testing Commands
* **Backend Unit Tests**:
  ```bash
  docker compose exec backend npm run test
  ```
* **Backend Integration / E2E Tests**:
  ```bash
  docker compose exec postgres psql -U allchrono -c "CREATE DATABASE allchrono_e2e;"
  docker compose exec -e DATABASE_URL=postgresql://allchrono:allchrono@postgres:5432/allchrono_e2e backend npx prisma migrate deploy
  docker compose exec -e DATABASE_URL=postgresql://allchrono:allchrono@postgres:5432/allchrono_e2e backend npm run test:e2e
  ```
* **Frontend Component Tests**:
  ```bash
  docker compose exec frontend npm test
  ```

### 1.6 Troubleshooting & Direct DB Access
* **Tail Logs**: `docker compose logs -f backend`
* **Direct Database CLI Connection**:
  ```bash
  docker compose exec postgres psql -U allchrono -d allchrono
  ```

### 1.7 UI Surface Walkthrough
* **Public Catalogue** (`/`): Browse watch listings with search-param pagination.
* **Public Watch Detail** (`/watches/:id`): Primary trust signal displaying service passport hash chain verification status.
* **Seller Console** (`/seller`): Dashboard listing watches and active trades with state-aware action CTAs ("Mark shipped", tracking links, auth failure notes).
* **Buyer Checkout** (`/checkout/:tradeId`): Multi-step purchase flow with client-side `Idempotency-Key` headers, dispute countdowns, "Release funds", and "Raise dispute" CTAs.

---

## 2. Database Architecture & ER Diagram

### 2.1 ER Diagram

```mermaid
erDiagram
    USERS ||--o{ WATCHES : "seller lists"
    USERS ||--o{ TRADES : "seller (SellerTrades)"
    USERS ||--o{ TRADES : "buyer (BuyerTrades)"
    USERS ||--o{ AUTHENTICATION_REPORTS : "authenticator issues"
    WATCHES ||--|| PASSPORTS : "owns"
    WATCHES ||--o{ TRADES : "subject of"
    TRADES ||--o| AUTHENTICATION_REPORTS : "has verdict for"
    PASSPORTS ||--o{ LEDGER_ENTRIES : "history"
    TRADES ||--o{ IDEMPOTENCY_KEYS : "escrow funding keys"

    USERS {
        string id PK
        string email UK
        string passwordHash
        string firstName
        string lastName
        json roles
        datetime createdAt
        datetime updatedAt
    }

    WATCHES {
        string id PK
        string referenceNumber UK
        string brand
        string model
        decimal askingPrice "Decimal(12,2)"
        string condition
        json photos
        string serialNumber UK
        string sellerId FK
        string passportId FK
        datetime createdAt
        datetime updatedAt
    }

    PASSPORTS {
        string id PK
        string serialNumber UK
        datetime createdAt
        datetime updatedAt
    }

    TRADES {
        string id PK
        string state "VarChar(50)"
        decimal grossPrice "Decimal(12,2)"
        decimal commission "Decimal(12,2)"
        decimal netPayout "Decimal(12,2)"
        decimal buyerFundedAmount "nullable"
        string trackingNumber "nullable"
        string disputeReason "nullable"
        datetime shipmentSlaDeadline "nullable"
        datetime disputeDeadline "nullable"
        datetime shippedAt "nullable"
        datetime deliveredAt "nullable"
        datetime releasedAt "nullable"
        string watchId FK
        string sellerId FK
        string buyerId FK
        datetime createdAt
        datetime updatedAt
    }

    AUTHENTICATION_REPORTS {
        string id PK
        string verdict "VarChar(20)"
        string notes "nullable"
        json photoHashes
        string tradeId FK
        string authenticatorId FK
        datetime createdAt
    }

    LEDGER_ENTRIES {
        string id PK
        string eventId UK
        string type "VarChar(50)"
        json payload
        string prevHash "SHA-256"
        string thisHash "SHA-256"
        string signer
        string passportId FK
        datetime createdAt
    }

    IDEMPOTENCY_KEYS {
        string id PK
        string key UK
        string requestBodyHash "VarChar(64)"
        json responseBody
        string tradeId FK
        datetime createdAt
    }
```

### 2.2 Enforced Invariants & Cascades
| Table | Mechanism | Business Guarantee |
|---|---|---|
| `trades` | Partial unique index `trades_active_watch_key` on `watchId` WHERE `state` is non-terminal | At most 1 active non-terminal Trade per watch |
| `ledger_entries` | `BEFORE UPDATE OR DELETE` trigger (`trg_ledger_entries_append_only`) | Immutability: ledger entries cannot be altered or deleted |
| `ledger_entries` | `UNIQUE(passportId, prevHash)` index | Direct hash chain forks are structurally impossible |
| `idempotency_keys` | `UNIQUE(key)` index | Identical key with different body yields 409 Conflict |

---

## 3. Passport Ledger Subsystem Deep Dive

### 3.1 Domain Model & Entry Types
The Passport provides a tamper-evident, append-only history record for every watch.

**Supported Entry Types:**
* `AUTHENTICATED`: Watch verified against physical/factory benchmarks.
* `RE_AUTHENTICATED`: Re-verified before resale.
* `SERVICED`: Servicing, maintenance, or pressure test event.
* `TRANSFERRED`: Ownership transfer (`payload: { to: userId }`).
* `REJECTED`: Authentication failed.

### 3.2 SHA-256 Hash Chain & Canonicalization
Hashes are calculated over a canonical JSON representation (keys sorted recursively, dates converted to ISO-8601 strings):

$$\text{thisHash} = \text{SHA-256}(\text{canonical}(\{ \text{type, payload, signer, createdAt} \}))$$
$$\text{prevHash} = \text{lastEntry.thisHash} \quad (\text{or } \text{"0"}^{64} \text{ for Genesis})$$

### 3.3 Append Flow (Write Path)
1. Lock passport row via `SELECT id FROM passports WHERE id = ? FOR UPDATE`.
2. Fetch tail entry `thisHash`.
3. Compute new entry `thisHash` from canonical content.
4. Insert into `ledger_entries`.

### 3.4 Read & Chain Verification Algorithm
When `GET /passport/by-serial/:serial` is queried:
1. Reconstruct chain by matching `prevHash` $\rightarrow$ `thisHash`.
2. Check for duplicate `prevHash` references (detects chain forks).
3. Re-compute SHA-256 hash for every entry and compare with stored `thisHash`.
4. If any mismatch or missing link is found, return `{ verified: false }` **without throwing a 500 server exception**.

### 3.5 Sequence & Flow Diagrams

```mermaid
flowchart TD
    A["GET /passport/by-serial/:serial"] --> B{"Passport Found?"}
    B -- No --> C["404 Not Found"]
    B -- Yes --> D["Load Ledger Entries"]
    D --> E["Build prevHash -> Entry Map"]
    E --> F{"Duplicate prevHash?"}
    F -- Yes (Fork) --> G["verified = false"]
    F -- No --> H["Walk Chain from Genesis (0x00...00)"]
    H --> I{"All Entries Valid & Hashes Match?"}
    I -- Yes --> J["verified = true"]
    I -- No --> K["verified = false"]
    J --> L["Return Json Response"]
    K --> L
    G --> L
```

---

## 4. Software Architecture Document (SAD)

### 4.1 Architecture Overview
AllChrono is built on a modular monolith backend architecture using **NestJS** and **Prisma ORM**, coupled with a **Next.js 14+ App Router** frontend.

### 4.2 Bounded Contexts & Module Ownership
* `trading`: Trade aggregate root, state machine transitions, 7% gross commission, net payout calculation.
* `watches`: Catalog management, watch detail queries, Passport associations.
* `passport`: Append-only PostgreSQL ledger, SHA-256 chain verification, public serial lookup.
* `escrow`: Escrow funding, release/refund execution, client/server idempotency key handling.
* `authentication`: Stub admin endpoint recording auth verdicts (`PASS`/`FAIL`/`INCONCLUSIVE`).
* `identity`: User accounts, bcrypt password hashing, JWT token issuance, role authorization.

### 4.3 Security & Role-Based Access Control (RBAC)
* Access control is enforced via JWT bearer tokens and NestJS `@Roles('SELLER', 'BUYER', 'AUTHENTICATOR', 'ADMIN')` decorators.
* Role-based data projections hide sensitive buyer payment info from sellers and vice-versa.

---

## 5. Software Requirements Specification (SRS)

### 5.1 Functional Requirements
* **FR-1**: Sellers can create listings; creating a watch automatically mints a Passport.
* **FR-2**: Buyers can browse public listings and initiate a Trade (`DRAFT`).
* **FR-3**: Trade lifecycle strictly enforces 14 allowable state transitions.
* **FR-4**: Escrow funding requires an `Idempotency-Key` header and validates request payload hashes.
* **FR-5**: Public can inspect watch service passports without authentication.

### 5.2 Non-Functional Requirements & Performance SLAs
* **NFR-1 (Security)**: Tamper-evident hash chain detects data modification.
* **NFR-2 (Financial Integrity)**: Fixed 7% commission calculation stored denormalized to avoid float drift.
* **NFR-3 (Availability)**: Single-command deployment via Docker Compose.

---

## 6. Trade State Machine Specification

### 6.1 Lifecycle States (14 States)
* **Happy Path**: `DRAFT` $\rightarrow$ `PENDING_AUTH` $\rightarrow$ `AUTH_PASSED` $\rightarrow$ `ESCROW_FUNDED` $\rightarrow$ `SHIPPED` $\rightarrow$ `DELIVERED` $\rightarrow$ `RELEASED`
* **Unhappy Terminals**: `AUTH_FAILED`, `EXPIRED`, `CANCELLED`, `REFUNDED_PRE_SHIP`, `LOST_IN_TRANSIT`, `REFUNDED_POST_DELIVERY`
* **Dispute Path**: `DELIVERED` $\rightarrow$ `DISPUTED` $\rightarrow$ `RELEASED` (seller win) or `REFUNDED_POST_DELIVERY` (buyer win)

### 6.2 Transition Rules & Invariants
Each method on the `Trade` aggregate root validates state transitions via `TradeStateMachine.assertTransition`. Illegal state transitions immediately throw an `InvalidTradeTransitionException`.

---

## 7. Complete API Specification

### 7.1 Authentication & User Endpoints
* `POST /auth/login` — Returns `{ accessToken: "<jwt>" }`
* `GET /auth/me` — Returns current authenticated user object

### 7.2 Watches & Catalogue Endpoints
* `GET /watches?page=1&limit=12&status=AVAILABLE` — Public RSC-friendly catalogue
* `GET /watches/:id` — Public watch details with passport link
* `POST /watches` — Seller creates listing (requires `SELLER` or `ADMIN` role)

### 7.3 Trading & Escrow Endpoints
* `POST /trades` — Buyer initiates trade against a watch
* `POST /trades/:id/submit-for-auth` — Seller submits watch for authentication
* `POST /trades/:id/authentication-verdict` — Authenticator records `PASS`/`FAIL`/`INCONCLUSIVE`
* `POST /trades/:id/fund-escrow` — Buyer funds escrow (requires `Idempotency-Key` header)
* `POST /trades/:id/mark-shipped` — Seller records tracking number
* `POST /trades/:id/mark-delivered` — Shipping webhook stub
* `POST /trades/:id/release` — Buyer or Admin releases funds to seller
* `POST /trades/:id/dispute` — Buyer raises dispute inside 14-day window
* `GET /trades/:id` — Role-masked trade projection (`SELLER` vs `BUYER` view)

### 7.4 Passport Public Endpoint
* `GET /passport/by-serial/:serial` — Public endpoint returning passport entries and `{ verified: true|false }`

---

## 8. User Stories & Acceptance Criteria

### 8.1 Seller User Stories
* **As a Seller**, I want to list a watch with photos and asking price so buyers can purchase it.
* **As a Seller**, I want to see my net payout ($Gross \times 0.93$) and 7% commission breakdown on my dashboard.
* **As a Seller**, I want to mark funded trades as shipped with a tracking number before the SLA deadline expires.

### 8.2 Buyer User Stories
* **As a Buyer**, I want to browse watch listings and verify their cryptographic service passport before buying.
* **As a Buyer**, I want my escrow funding action to be idempotent so network retries do not charge me twice.
* **As a Buyer**, I want a 14-day dispute window after delivery to inspect the watch before funds release.

### 8.3 Authenticator User Stories
* **As an Authenticator**, I want to record physical authentication verdicts (`PASS`/`FAIL`) with inspection notes and photo hashes.

---

## 9. Project Management Tasklist & Roadmap

* [x] Core domain model & Prisma PostgreSQL schema definition
* [x] Append-only PostgreSQL trigger for `ledger_entries`
* [x] Trade state machine aggregate root & 7% commission math
* [x] Role-masked trade projections (`formatTradeProjection`)
* [x] Escrow idempotency key SHA-256 header processing
* [x] Passport SHA-256 canonical hash chain verification on read
* [x] Next.js 14+ App Router Seller Console (Surface A) & Buyer Checkout (Surface B)
* [x] Automated unit test suite (16 test suites, 149 passing tests)
* [x] Single-command Docker Compose stack & demo seed script
