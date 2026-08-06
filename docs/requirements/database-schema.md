# Database Schema Requirements

## AllChrono — Verified Trade Pipeline

**Document Version:** 1.0
**Date:** 2026-08-04

---

## 1. Overview

The system uses PostgreSQL as the primary data store. All tables are designed to support the Trade state machine, Passport hash chain, and role-based projections.

---

## 2. Entity Tables

### users

Stores user accounts with role information.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Unique user identifier |
| email | VARCHAR(255) | UNIQUE, NOT NULL | User email |
| password_hash | VARCHAR(255) | NOT NULL | Bcrypt-hashed password |
| role | VARCHAR(50) | NOT NULL | BUYER, SELLER, AUTHENTICATOR, ADMIN |
| kyc_status | VARCHAR(50) | DEFAULT 'PENDING' | Simulated KYC status |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Account creation timestamp |

### watches

Stores watch listings.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Unique watch identifier |
| reference_number | VARCHAR(100) | UNIQUE, NOT NULL | Watch reference number |
| brand | VARCHAR(100) | NOT NULL | Watch brand |
| model | VARCHAR(100) | NOT NULL | Watch model |
| asking_price | DECIMAL(12,2) | NOT NULL | Listing price |
| condition | VARCHAR(50) | NOT NULL | Watch condition |
| photos | TEXT[] | NOT NULL | Listing photo URLs |
| passport_id | UUID | FK → passports.id | Current Passport reference |
| seller_id | UUID | FK → users.id, NOT NULL | User who listed the watch |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Listing creation timestamp |

### passports

Stores the append-only passport record for each watch.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Unique passport identifier |
| watch_id | UUID | FK → watches.id, UNIQUE | Associated watch |
| serial_number | VARCHAR(100) | NOT NULL, UNIQUE | Watch serial fingerprint |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Passport creation timestamp |

### ledger_entries

Append-only passport ledger. No updates or deletes permitted.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Unique entry identifier |
| passport_id | UUID | FK → passports.id, NOT NULL | Associated passport |
| entry_type | VARCHAR(50) | NOT NULL | AUTHENTICATED, SERVICED, TRANSFERRED, RE_AUTHENTICATED |
| payload | JSONB | NOT NULL | Entry-specific data |
| prev_hash | VARCHAR(64) | NOT NULL | SHA-256 of previous entry's canonical JSON |
| this_hash | VARCHAR(64) | NOT NULL | SHA-256 of this entry's canonical JSON |
| signer | VARCHAR(255) | NOT NULL | Signer identifier (static keypair) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Entry creation timestamp |

**Indexes:**
- `idx_ledger_entries_passport_id` ON ledger_entries(passport_id)
- `idx_ledger_entries_prev_hash` ON ledger_entries(prev_hash)
- `idx_ledger_entries_this_hash` ON ledger_entries(this_hash)

### trades

The Trade aggregate root.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Unique trade identifier |
| watch_id | UUID | FK → watches.id, NOT NULL | Associated watch |
| seller_id | UUID | FK → users.id, NOT NULL | Seller user |
| buyer_id | UUID | FK → users.id, NOT NULL | Buyer user |
| state | VARCHAR(50) | NOT NULL | Current state in state machine |
| gross_amount | DECIMAL(12,2) | NOT NULL | Gross trade amount |
| commission_rate | DECIMAL(5,4) | DEFAULT 0.07 | Fixed 7% commission |
| commission_amount | DECIMAL(12,2) | GENERATED ALWAYS AS (gross_amount * commission_rate) STORED | Computed commission |
| net_payout | DECIMAL(12,2) | GENERATED ALWAYS AS (gross_amount - commission_amount) STORED | Computed net payout |
| buyer_funded_amount | DECIMAL(12,2) | NULL | Amount buyer has funded |
| dispute_deadline | TIMESTAMPTZ | NULL | Deadline for dispute window |
| shipment_sla_deadline | TIMESTAMPTZ | NULL | Seller's shipment SLA deadline |
| tracking_number | VARCHAR(100) | NULL | Shipping tracking number |
| auth_verdict | VARCHAR(20) | NULL | PASS, FAIL, INCONCLUSIVE |
| auth_notes | TEXT | NULL | Authenticator notes |
| auth_photo_hashes | TEXT[] | NULL | Hashes of auth photos |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Trade creation timestamp |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update timestamp |

**Indexes:**
- `idx_trades_watch_id` ON trades(watch_id)
- `idx_trades_state` ON trades(state)
- `idx_trades_seller_id` ON trades(seller_id)
- `idx_trades_buyer_id` ON trades(buyer_id)

**Constraint:** At most one non-terminal trade per watch (enforced via partial unique index or application-level check).

### idempotency_keys

Stores idempotency keys for escrow funding.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Unique identifier |
| idempotency_key | VARCHAR(255) | UNIQUE, NOT NULL | Client-supplied idempotency key |
| trade_id | UUID | FK → trades.id, NOT NULL | Associated trade |
| request_body_hash | VARCHAR(64) | NOT NULL | SHA-256 of the request body |
| response_body | JSONB | NOT NULL | Cached response |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Key creation timestamp |

---

## 3. Schema Constraints and Invariants

### 3.1 Watch Uniqueness in Non-Terminal Trades

A watch can be the subject of at most one non-terminal Trade at a time. This is enforced by:
1. Application-level check in the `trading` module before creating or transitioning a trade.
2. A partial index on `trades` for non-terminal states:

```sql
CREATE UNIQUE INDEX trades_active_watch_key
ON trades("watchId")
WHERE "state" NOT IN ('RELEASED', 'REFUNDED_PRE_SHIP', 'REFUNDED_POST_DELIVERY', 'EXPIRED', 'CANCELLED', 'LOST_IN_TRANSIT', 'AUTH_FAILED');
```

Created by the `20260804120000_trading_module` migration. `DISPUTED` is intentionally not excluded: a disputed trade is non-terminal (it resolves to `RELEASED` or `REFUNDED_POST_DELIVERY`), so it still locks the watch.

### 3.2 Append-Only Ledger

The `ledger_entries` table has no UPDATE or DELETE permissions at the application level. All modifications are INSERT-only.

**Enforcement:** A `BEFORE UPDATE OR DELETE` trigger (`trg_ledger_entries_append_only`, function `prevent_ledger_entries_mutation()`) rejects any UPDATE or DELETE at the database level. Deleting a Passport cascades to its entries (the trigger only blocks direct deletes). This is created by the `20260804120000_ledger_append_only` migration.

### 3.3 Hash Chain Integrity

Each `ledger_entries` row must satisfy:
- `prev_hash` = SHA-256 of the previous entry's canonical JSON form
- `this_hash` = SHA-256 of the current entry's canonical JSON form

This is verified on read by the passport module, not enforced at the database level.

### 3.4 Domain and Money CHECK Constraints

The following CHECK constraints are enforced at the database level by the `20260805100000_db_invariants_check_constraints` migration:

| Table | Constraint | Rule |
|-------|-----------|------|
| trades | `trades_state_check` | state is one of the 14 domain states |
| trades | `trades_gross_price_check` | grossPrice > 0 |
| trades | `trades_commission_check` | commission >= 0 |
| trades | `trades_net_payout_check` | netPayout = grossPrice - commission |
| trades | `trades_buyer_funded_amount_check` | buyerFundedAmount is NULL or > 0 |
| authentication_reports | `authentication_reports_verdict_check` | verdict is PASS, FAIL, or INCONCLUSIVE |
| users | `users_roles_array_check` | roles is a JSON array |
| watches | `watches_asking_price_check` | askingPrice > 0 |

**Important:** These constraints, the append-only trigger, and the partial unique index are all created via raw-SQL migrations because the Prisma schema DSL cannot express CHECK constraints or partial indexes. `prisma db push` will drop them; always use `prisma migrate`.

---

## 4. ER Diagram (Textual)

```
users ──┬──< watches (seller_id)
        │
        ├──< trades (seller_id)
        │
        └──< trades (buyer_id)

watches ──< trades
watches ──< passports
passports ──< ledger_entries
trades ──< idempotency_keys
```