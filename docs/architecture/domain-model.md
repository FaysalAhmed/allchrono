# Domain Model Requirements

## AllChrono — Verified Trade Pipeline

**Document Version:** 1.0
**Date:** 2026-08-04

---

## 1. Overview

This document defines the domain model for the AllChrono Verified Trade Pipeline using Domain-Driven Design (DDD) principles. The domain is centered on the **Trade** aggregate, with supporting entities for Watch, Passport, User, AuthenticationReport, and LedgerEntry.

---

## 2. Bounded Contexts

| Bounded Context | Module | Responsibility |
|----------------|--------|---------------|
| Trading | `trading` | Trade lifecycle, state transitions, commission calculation |
| Catalog | `watches` | Watch listings, inventory management |
| Passport | `passport` | Append-only ledger, chain integrity |
| Authentication | `authentication` | Auth verdict recording (stub) |
| Escrow | `escrow` | Fund holding, release, refund, idempotency |
| Identity | `identity` | User management, JWT, role-based access |

---

## 3. Core Entities

### 3.1 Watch (Aggregate Root: none — referenced by Trade)

A physical luxury watch listed on the platform.

**Attributes:**
- `id`: UUID
- `referenceNumber`: string
- `brand`: string
- `model`: string
- `askingPrice`: decimal
- `condition`: string
- `photos`: string[]
- `passportReference`: UUID → Passport
- `sellerId`: UUID → User

**Invariants:**
- A Watch can be the subject of at most one non-terminal Trade at a time.

### 3.2 Passport (Aggregate Root)

The append-only history record for a single watch. Survives ownership changes.

**Attributes:**
- `id`: UUID
- `watchId`: UUID → Watch
- `serialNumber`: string (unique fingerprint)
- `entries`: LedgerEntry[] (ordered list)

**Invariants:**
- The ledger is append-only. No update, delete, or reordering.
- Every entry's `prevHash` must equal the SHA-256 of the previous entry's canonical JSON form.

### 3.3 LedgerEntry (Value Object within Passport)

One row in the append-only passport ledger.

**Attributes:**
- `id`: UUID
- `passportId`: UUID → Passport
- `type`: enum (AUTHENTICATED, SERVICED, TRANSFERRED, RE_AUTHENTICATED)
- `payload`: JSONB
- `prevHash`: string (SHA-256)
- `thisHash`: string (SHA-256)
- `signer`: string
- `createdAt`: timestamp

### 3.4 User (Aggregate Root)

A platform user who can take on the roles of Buyer, Seller, Authenticator, or Admin.

**Attributes:**
- `id`: UUID
- `email`: string
- `passwordHash`: string
- `roles`: Role[] (BUYER, SELLER, AUTHENTICATOR, ADMIN)
- `kycStatus`: enum (PENDING, VERIFIED, REJECTED) — simulated
- `payoutMethod`: string — simulated
- `fundingMethod`: string — simulated

### 3.5 Trade (Aggregate Root)

The transactional aggregate. One Watch, one Seller, one Buyer, one lifecycle.

**Attributes:**
- `id`: UUID
- `watchId`: UUID → Watch
- `sellerId`: UUID → User
- `buyerId`: UUID → User
- `state`: TradeState (enum)
- `grossAmount`: decimal
- `commissionRate`: decimal (fixed 0.07)
- `commissionAmount`: decimal (computed)
- `netPayout`: decimal (computed: gross - commission)
- `buyerFundedAmount`: decimal (nullable)
- `disputeDeadline`: timestamp (nullable)
- `shipmentSLADeadline`: timestamp (nullable)
- `trackingNumber`: string (nullable)
- `authVerdict`: enum (PASS, FAIL, INCONCLUSIVE) (nullable)
- `authNotes`: string (nullable)
- `authPhotoHashes`: string[] (nullable)
- `createdAt`: timestamp
- `updatedAt`: timestamp

**Invariants:**
- State transitions must follow the defined state machine.
- ESCROW_FUNDED is the only state from which funds can flow to the seller's balance, and only via RELEASED.
- Commission is 7% of gross (fixed constant).
- Buyer and Seller see different projections of the same Trade.

### 3.6 AuthenticationReport (Value Object)

The verifier's verdict on a specific Watch for a specific Trade.

**Attributes:**
- `verdict`: enum (PASS, FAIL, INCONCLUSIVE)
- `authenticatorId`: UUID → User
- `notes`: string
- `photoHashes`: string[]

---

## 4. Value Objects

| Value Object | Belongs To | Attributes |
|-------------|-----------|-----------|
| Money | Trade | amount (decimal), currency (string) |
| WatchReference | Watch | referenceNumber, brand, model |
| PassportFingerprint | Passport | serialNumber |
| LedgerEntryHash | LedgerEntry | prevHash, thisHash |
| Commission | Trade | rate (fixed 7%), amount (computed) |

---

## 5. Domain Services

| Service | Responsibility |
|---------|---------------|
| `TradeStateMachine` | Validates state transitions, enforces guards |
| `CommissionCalculator` | Computes commission (7% of gross) and net payout |
| `PassportChainVerifier` | Verifies hash chain integrity on read |
| `IdempotencyService` | Handles idempotency key storage and lookup for escrow funding |
| `ProjectionService` | Returns role-specific Trade projections (buyer vs seller view) |

---

## 6. Repository Interfaces

| Repository | Aggregate Root | Key Operations |
|-----------|---------------|----------------|
| `TradeRepository` | Trade | findById, save, findActiveByWatchId |
| `WatchRepository` | Watch | findById, findBySeller, findAvailable |
| `PassportRepository` | Passport | findByWatchId, findBySerial, saveEntry |
| `LedgerEntryRepository` | LedgerEntry | findByPassportId (ordered) |
| `UserRepository` | User | findById, findByEmail |
| `IdempotencyKeyRepository` | IdempotencyKey | findByKey, save |