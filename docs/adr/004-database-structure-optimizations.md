# ADR 004: Database Structure Optimizations

## Status

Accepted

## Context

The PostgreSQL schema (users, watches, passports, ledger_entries, trades, idempotency_keys) was reviewed for optimization opportunities. Candidate optimizations included: replacing VARCHAR status columns with ENUM/CHECK constraints, composite indexes for hot queries, explicit referential-integrity behavior, DB-level `updated_at` maintenance, generated columns for commission/net payout, GIN/pg_trgm search indexes, ledger partitioning, and normalization of photo columns.

This ADR records which changes were agreed and applied (migration `20260816120000_issue32_db_optimizations`), and which candidates were evaluated and deliberately rejected with the reasoning.

## Decision

Apply the following optimizations in a single additive migration:

1. **Domain CHECK on `ledger_entries.type`.** The remaining status-like column without a DB guard. Allowed set: `CREATED` (seed genesis), `AUTHENTICATED`, `SERVICED`, `TRANSFERRED`, `RE_AUTHENTICATED`, `REJECTED` — mirroring `PASSPORT_ENTRY_TYPES` in `backend/src/passport/passport.service.ts` plus the genesis type. A CHECK is chosen over a Postgres ENUM so future types are added with a trivial `ALTER TABLE ... DROP/ADD CONSTRAINT` instead of an `ALTER TYPE`.

2. **Composite indexes for hot queries.**
   - `trades(sellerId, state)` and `trades(buyerId, state)` — the seller/buyer dashboard queries "my trades" and filter by state. Previously these scanned the table; now they use a narrow index.
   - `ledger_entries(passportId, createdAt)` — the passport `walkChain` read path filters by `passportId` and orders by `(createdAt, id)`. The composite index serves both the filter and the sort, so the existing plain `(passportId)` index is dropped as redundant (the composite's leading column covers it).

3. **DB-level `updated_at` trigger.** Prisma's `@updatedAt` remains the primary writer, but a `BEFORE UPDATE` trigger on `users`, `watches`, `passports`, and `trades` guarantees every row's `updatedAt` is maintained even for direct SQL writes.

4. **Reconcile `idempotency_keys.tradeId` FK to RESTRICT.** The DB already enforces RESTRICT; the Prisma schema declared `onDelete: Cascade`, a drift. RESTRICT is the correct behavior: an idempotency key must never be silently dropped with its trade, otherwise replaying a stale key against a new trade could return a cached response for a different body. `schema.prisma` is updated to match.

## Rationale

- The applied changes are additive, low-risk, and directly serve the hot read paths (dashboards, passport verification) identified in the code.
- CHECK constraints are already the established pattern in this codebase (`trades_state_check`, `authentication_reports_verdict_check`), keeping one consistent convention instead of mixing ENUMs and CHECKs.
- All existing rows satisfy the new `type` CHECK (verified against the live DB), so the migration cannot fail on legacy data.

## Alternatives Considered (rejected)

- **Postgres ENUM types** for `state` / `role` / `condition` / `entry_type` / `auth_verdict`: rejected. `state` and `auth_verdict` already have CHECK constraints; mixing ENUM and CHECK across columns would be inconsistent. ENUMs make adding values an `ALTER TYPE` (table-rewriting in some cases), while CHECKs are trivially updatable. Prisma also models these as plain strings, so ENUMs would add ORM friction.
- **CHECK constraint on `watches.condition`:** rejected for now. The values are inconsistent across the codebase (`CreateWatchDto` advertises `NEW_UNWORN/MINT/EXCELLENT/GOOD/FAIR`, `seed.js` writes `Excellent/Very good/Like new`, the frontend uses `MINT`/`EXCELLENT`). Enforcing any fixed set today would reject legitimate existing data. Requires a separate standardization effort before a DB guard is safe.
- **Generated columns for `commission` / `net_payout`:** rejected. The values are written explicitly by the ORM and the DB already enforces `netPayout = grossPrice - commission` via `trades_net_payout_check`. Converting to generated columns would conflict with Prisma writes and buy nothing beyond the existing invariant.
- **`idempotency_keys(key, tradeId)` composite index:** rejected as redundant — `key` already has a global UNIQUE index, so a composite adds no selectivity.
- **Circular FK `watches.passport_id ↔ passports.watch_id`:** rejected as a non-issue. The current schema has a single-direction FK `watches.passport_id → passports.id` (RESTRICT); `passports` has no `watch_id` column, so there is nothing circular to resolve.
- **GIN / `pg_trgm` search indexes on `brand` / `model` / `reference_number`:** rejected for now. No SQL-side search exists — the catalogue filters in application memory (`watches.service.list`). An index with no query to serve is dead weight (write amplification + storage). Add when a real search endpoint ships.
- **Partitioning `ledger_entries` (e.g., pg_partman):** rejected as over-engineering at current scale. The append-only trigger and `(passportId, prevHash)` anti-fork index already constrain growth; partitioning (and pg_partman, an external extension) is tracked as future work in `docs/improvements.md` if the ledger grows materially.
- **Normalizing `photos` / `photoHashes` into child tables:** rejected. The arrays are small, always fetched together with their parent, and never queried independently; a child table would add N+1 joins for no query benefit.

## Consequences

- Dashboard and passport read paths use narrower indexes; the passport index change also removes one redundant index, saving write/storage overhead.
- New ledger entry types require a coordinated `ALTER TABLE ... CONSTRAINT` change if a type is added.
- Direct SQL writes now keep `updatedAt` fresh on `users`, `watches`, `passports`, and `trades`.
- `schema.prisma` and the live database are back in sync for `idempotency_keys` and the new indexes; `prisma migrate dev` will not detect drift from this change.
- No regression in existing trade/passport behavior; the migration is additive apart from dropping the redundant `ledger_entries_passportId_idx`.
