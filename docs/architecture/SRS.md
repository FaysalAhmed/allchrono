# Software Requirements Specification (SRS)

## AllChrono — Verified Trade Pipeline

**Document Version:** 1.0
**Project:** Lead Full-Stack Engineer Take-Home
**Date:** 2026-08-04

---

## 1. Introduction

### 1.1 Purpose

This document defines the software requirements for the AllChrono Verified Trade Pipeline — a vertical slice of the transactional spine that underpins the secondary luxury watch market platform. It covers the backend (NestJS + PostgreSQL), frontend (Next.js 14+ App Router), and the Passport append-only ledger module.

### 1.2 Scope

The system encompasses:
- Backend services for trade lifecycle management, watch listings, passport ledger, authentication, and escrow operations.
- A REST API surface with JWT-based authentication and role-based access control.
- Two frontend surfaces: a Seller Console and a Buyer Checkout flow.
- A simulated blockchain passport module with hash-chained integrity verification.

### 1.3 Definitions and Acronyms

| Term | Definition |
|------|-----------|
| AllChrono | The platform for the secondary luxury watch market |
| Trade | The transactional aggregate representing a single watch sale |
| Passport | Append-only history record for a watch, cryptographically chained |
| LedgerEntry | A single row in the passport ledger |
| ESCROW_FUNDED | State where buyer funds are held in escrow |
| Idempotency Key | A client-supplied key to ensure exactly-once processing |
| DDD | Domain-Driven Design |
| ADR | Architecture Decision Record |
| RSC | React Server Component |
| SLA | Service Level Agreement (shipment deadline) |

### 1.4 References

- AllChrono Take-Home Project PDF specification
- NestJS documentation
- Next.js 14+ App Router documentation

---

## 2. Overall Description

### 2.1 Product Perspective

AllChrono is a regulated escrow, authentication, and cross-border settlement layer for the secondary luxury watch market. The system replaces a historically manual process (PDFs, WhatsApp, seller goodwill) with a transactional digital backbone.

This take-home focuses on a vertical slice: the Trade aggregate and its surrounding services. The blockchain element (Passport) is a thin append-only ledger, not a full blockchain implementation.

### 2.2 User Roles

| Role | Description |
|------|-------------|
| BUYER | Browses watches, initiates trades, funds escrow, raises disputes |
| SELLER | Lists watches, submits trades for authentication, marks shipment |
| AUTHENTICATOR | Records authentication verdicts (PASS/FAIL/INCONCLUSIVE) |
| ADMIN | Full access, can perform any operation |

### 2.3 Assumptions and Constraints

- Cryptocurrency, KYC, and payment-gateway integrations are simulated.
- Docker Compose is sufficient for infrastructure; no Kubernetes or cloud deployment required.
- Commission is a fixed 7% of gross; no dynamic pricing engine is needed.
- The Passport hash chain uses a static keypair loaded from environment variables.
- The escrow-funding endpoint must be idempotent on a buyer-supplied idempotency key.

---

## 3. Functional Requirements

### 3.1 Authentication Module

| ID | Requirement |
|----|------------|
| AUTH-001 | The system shall issue JWT tokens via `POST /auth/login`. |
| AUTH-002 | The system shall enforce role-based access control using JWT role guards. |
| AUTH-003 | The system shall support roles: BUYER, SELLER, AUTHENTICATOR, ADMIN. |
| AUTH-004 | Refresh tokens are optional. |

### 3.2 Watch Listing Module

| ID | Requirement |
|----|------------|
| WATCH-001 | A seller shall create a watch listing via `POST /watches`. |
| WATCH-002 | A buyer shall browse watch listings via `GET /watches?status=...`. |
| WATCH-003 | A public user shall view watch details via `GET /watches/:id`. |
| WATCH-004 | A watch listing shall include: reference number, brand, model, asking price, condition, listing photos, and current Passport reference. |

### 3.3 Trade Module

| ID | Requirement |
|----|------------|
| TRADE-001 | A buyer shall initiate a trade against a watch via `POST /trades`. |
| TRADE-002 | A seller shall submit a trade for authentication via `POST /trades/:id/submit-for-auth`. |
| TRADE-003 | An authenticator shall record a verdict via `POST /trades/:id/authentication-verdict`. |
| TRADE-004 | A buyer shall fund escrow via `POST /trades/:id/fund-escrow` with an `Idempotency-Key` header. |
| TRADE-005 | A seller shall mark a trade as shipped via `POST /trades/:id/mark-shipped` with a tracking number. |
| TRADE-006 | A shipping webhook stub shall mark delivery via `POST /trades/:id/mark-delivered`. |
| TRADE-007 | A buyer shall release funds via `POST /trades/:id/release`. |
| TRADE-008 | A buyer shall raise a dispute via `POST /trades/:id/dispute`. |
| TRADE-009 | Any party shall view trade details via `GET /trades/:id` (projection depends on caller role). |

### 3.4 Passport Module

| ID | Requirement |
|----|------------|
| PASSPORT-001 | The system shall append a LedgerEntry to the passport ledger for each state change. |
| PASSPORT-002 | Each LedgerEntry shall have: type, payload, prev_hash, this_hash, signer. |
| PASSPORT-003 | The `prev_hash` of each entry shall equal the SHA-256 of the previous entry's canonical JSON form. |
| PASSPORT-004 | The `/passport/by-serial/:serial` endpoint shall verify the entire chain on read and return a `verified` flag. |
| PASSPORT-005 | A tampered row shall cause `verified=false` without throwing an error. |
| PASSPORT-006 | The passport lookup endpoint shall be public (no auth required). |
| PASSPORT-007 | The passport ledger is append-only; no update, delete, or reordering is permitted. |

### 3.5 Escrow Module

| ID | Requirement |
|----|------------|
| ESCROW-001 | The escrow-funding endpoint shall be idempotent on the buyer-supplied idempotency key. |
| ESCROW-002 | A retried request with the same key and same body shall return the original result. |
| ESCROW-003 | A retried request with the same key and different body shall fail with HTTP 409. |
| ESCROW-004 | Funds shall only flow to the seller from the ESCROW_FUNDED state via the RELEASED transition. |
| ESCROW-005 | Commission is 7% of gross. Net payout = gross - commission. |

### 3.6 Frontend — Seller Console

| ID | Requirement |
|----|------------|
| UI-SELLER-001 | The dashboard shall list the seller's watches and active trades with state-aware actions. |
| UI-SELLER-002 | A SHIPPED trade shall display a tracking link. |
| UI-SELLER-003 | An ESCROW_FUNDED trade shall display a "Mark shipped" CTA with a tracking-number form. |
| UI-SELLER-004 | An AUTH_FAILED trade shall display the failure reason. |
| UI-SELLER-005 | The create-listing flow shall be a multi-step form with client-side validation. |
| UI-SELLER-006 | The create-listing flow shall use optimistic UI on submit with a rollback path on server error. |
| UI-SELLER-007 | The trade detail view shall show net payout, commission line item, shipment SLA countdown, and passport entry history. |

### 3.7 Frontend — Buyer Checkout

| ID | Requirement |
|----|------------|
| UI-BUYER-001 | The public catalogue shall be rendered as a Server Component with SEO-correct metadata (title, description, canonical, OpenGraph, structured data). |
| UI-BUYER-002 | Pagination shall use search params, not client state. |
| UI-BUYER-003 | The public watch detail page shall be server-rendered and include passport history from the public passport endpoint. |
| UI-BUYER-004 | The checkout flow shall implement the idempotency-key contract on the client side (prevent double-funding on double-click or flaky network). |
| UI-BUYER-005 | The post-purchase view shall show dispute-window countdown, "release funds" CTA, and "raise dispute" CTA with a reason. |

---

## 4. Non-Functional Requirements

### 4.1 Performance

| ID | Requirement |
|----|------------|
| PERF-001 | The passport chain verification endpoint shall handle chains of arbitrary length without timing out. |
| PERF-002 | The seller dashboard shall load within a reasonable time for typical watch counts (up to 100 active watches). |
| PERF-003 | The public catalogue shall support pagination with search params for efficient loading. |

### 4.2 Security

| ID | Requirement |
|----|------------|
| SEC-001 | All authenticated endpoints shall require a valid JWT. |
| SEC-002 | Role guards shall enforce that only authorized roles can access specific endpoints. |
| SEC-003 | Buyer and Seller shall see different projections of the same Trade; neither shall see the other's payment instrument details. |
| SEC-004 | The passport lookup endpoint shall be public but must verify chain integrity on every read. |

### 4.3 Reliability

| ID | Requirement |
|----|------------|
| REL-001 | The escrow-funding endpoint shall guarantee exactly-once semantics via idempotency keys. |
| REL-002 | The system shall enforce all hard invariants at all times. |
| REL-003 | Database transactions shall be used to maintain consistency across state transitions. |

### 4.4 Maintainability

| ID | Requirement |
|----|------------|
| MNT-001 | The codebase shall include at least two ADRs documenting key architecture decisions. |
| MNT-002 | The README shall cover how to run, how to test, design decisions, and future improvements. |
| MNT-003 | Commit history shall explain the why, not just the what. |

### 4.5 Deployment

| ID | Requirement |
|----|------------|
| DEP-001 | The system shall be deployable via `docker-compose up`. |
| DEP-002 | The README shall include a single command to take a reviewer from clone to running app. |

---

## 5. Seed Data Requirements

The seed script shall create:
1. One seller user
2. One buyer user
3. One authenticator user
4. Three watches in different states:
   - One DRAFT trade
   - One with an active SHIPPED trade
   - One with a RELEASED trade and a populated passport