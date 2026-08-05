# AllChrono Database Diagram

**Date:** 2026-08-05
**Source of truth:** `backend/prisma/schema.prisma` (branch `feature/9-database-schema`)

ER diagram of the current PostgreSQL schema (7 tables). Table names in the diagram match the actual `@@map` table names.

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
        string email UK "unique"
        string passwordHash
        string firstName
        string lastName
        json roles
        string kycStatus "default PENDING"
        datetime createdAt
        datetime updatedAt
    }

    WATCHES {
        string id PK
        string referenceNumber UK "unique"
        string brand
        string model
        decimal askingPrice "Decimal(12,2)"
        string condition
        json photos
        string serialNumber UK "unique"
        string sellerId FK "users.id (RESTRICT)"
        string passportId FK "passports.id (RESTRICT), 1:1"
        datetime createdAt
        datetime updatedAt
    }

    PASSPORTS {
        string id PK
        string serialNumber UK "unique"
        datetime createdAt
        datetime updatedAt
    }

    TRADES {
        string id PK
        string state "VarChar(50)"
        decimal grossPrice "Decimal(12,2)"
        decimal commission "Decimal(12,2)"
        decimal netPayout "Decimal(12,2)"
        string trackingNumber "nullable"
        datetime disputeDeadline "nullable"
        datetime shippedAt "nullable"
        datetime deliveredAt "nullable"
        datetime releasedAt "nullable"
        string watchId FK "watches.id (RESTRICT)"
        string sellerId FK "users.id (RESTRICT)"
        string buyerId FK "users.id (RESTRICT)"
        datetime createdAt
        datetime updatedAt
    }

    IDEMPOTENCY_KEYS {
        string id PK
        string idempotencyKey UK "unique"
        string tradeId FK "trades.id (RESTRICT)"
        string requestBodyHash
        json responseBody
        datetime createdAt
    }

    AUTHENTICATION_REPORTS {
        string id PK
        string verdict "VarChar(20)"
        string notes "nullable"
        json photoHashes
        string tradeId FK "trades.id (CASCADE), 1:1"
        string authenticatorId FK "users.id (RESTRICT)"
        datetime createdAt
    }

    LEDGER_ENTRIES {
        string id PK
        string type "VarChar(50)"
        json payload
        string prevHash "SHA-256"
        string thisHash "SHA-256"
        string signer
        string passportId FK "passports.id (CASCADE)"
        datetime createdAt
    }
```

## Indexes and invariants

| Table | Index / constraint | Purpose |
|-------|--------------------|---------|
| `trades` | `trades_active_watch_key` — partial unique on `watchId` WHERE `state` NOT IN (RELEASED, REFUNDED_PRE_SHIP, REFUNDED_POST_DELIVERY, EXPIRED, CANCELLED, LOST_IN_TRANSIT, AUTH_FAILED) | at most one non-terminal Trade per watch |
| `trades` | `trades_watchId_state_idx` | watch + state lookups |
| `idempotency_keys` | unique `idempotencyKey` | escrow funding is idempotent on the key; a reused key with a different body is rejected with 409 |
| `ledger_entries` | index on `passportId` | passport history reads |

## Delete rules

- `watches`, `trades`, `authentication_reports.authenticator`, `idempotency_keys` → `RESTRICT` (a user/trade with history cannot be deleted).
- `authentication_reports.trade` → `CASCADE` (report dies with its trade).
- `ledger_entries.passport` → `CASCADE` (ledger history dies with the passport).

> Note: on this branch the passport hash chain is verified in application code only — `ledger_entries` has no append-only trigger and no `(passportId, prevHash)` anti-fork index yet (added in a later passport-module branch).
