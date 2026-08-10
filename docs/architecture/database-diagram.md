# AllChrono Database Diagram

**Date:** 2026-08-05
**Source of truth:** `backend/prisma/schema.prisma`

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
        string password
        string firstName
        string lastName
        json roles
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
        string eventId UK "unique, idempotency key"
        string type "VarChar(50)"
        json payload
        string prevHash "SHA-256"
        string thisHash "SHA-256"
        string signer
        string passportId FK "passports.id (RESTRICT)"
        datetime createdAt
    }

    IDEMPOTENCY_KEYS {
        string id PK
        string key UK "unique"
        string requestBodyHash "VarChar(64)"
        json responseBody
        string tradeId FK "trades.id (CASCADE)"
        datetime createdAt
    }
```

## Invariants enforced at the database level

| Table | Mechanism |
|-------|-----------|
| `trades` | Partial unique index `idx_trades_active_watch` on `watchId` WHERE `state` is non-terminal → at most one active Trade per watch |
| `ledger_entries` | `BEFORE UPDATE OR DELETE` trigger → append-only; `UNIQUE (passportId, prevHash)` → no chain forks; `UNIQUE (eventId)` → idempotent appends |
| `idempotency_keys` | `UNIQUE (key)` → same-key-different-body returns 409 |

## Delete rules

- `watches`, `trades`, `authentication_reports.authenticator` → `RESTRICT` (a user with history cannot be deleted).
- `authentication_reports.trade` → `CASCADE` (report dies with its trade).
- `ledger_entries.passport` → `RESTRICT` (ledger history must never be silently dropped).
- `idempotency_keys.trade` → `CASCADE` (funding keys die with the trade).
