-- Issue #32: database structure optimizations.
--
-- Chosen optimizations (see docs/adr/004-database-structure-optimizations.md):
--
-- 1. CHECK constraint on ledger_entries.type: closes the remaining status-like
--    column that had no DB-level domain guard. The set covers the seed genesis
--    type (CREATED) plus every type in PASSPORT_ENTRY_TYPES
--    (backend/src/passport/passport.service.ts). No ENUM type is used: adding
--    a value later costs an ALTER TYPE; a CHECK is trivially updatable.
--
-- 2. Composite indexes for hot query paths:
--    - trades(sellerId, state)  /  trades(buyerId, state): dashboard lookups
--      ("my trades, filtered by state") now scan one narrow index instead of a
--      full table scan.
--    - ledger_entries(passportId, createdAt): the passport walkChain read path
--      filters by passportId AND orders by (createdAt, id); the composite index
--      serves both the filter and the sort, so the previous plain (passportId)
--      index is dropped as redundant (a composite index covers its prefix).
--
-- 3. DB-level updated_at guard: Prisma's @updatedAt remains the primary
--    mechanism, but a BEFORE UPDATE trigger makes direct SQL writes set
--    updatedAt too, so every row stays consistent no matter the writer.
--
-- Deliberately NOT applied here (rationale in the ADR): Postgres ENUM types,
--   watches.condition CHECK (values are inconsistent across DTO/seed/frontend
--   and need standardising first), generated columns for commission/netPayout,
--   pg_trgm search indexes (no SQL-side search exists yet), ledger partitioning
--   and photos child tables (over-engineering at current scale), and a
--   redundant (key, tradeId) index on idempotency_keys (key is already unique).

-- 1. Domain CHECK for ledger entry types.
ALTER TABLE "ledger_entries"
    ADD CONSTRAINT "ledger_entries_type_check"
    CHECK ("type" IN (
        'CREATED', 'AUTHENTICATED', 'SERVICED',
        'TRANSFERRED', 'RE_AUTHENTICATED', 'REJECTED'
    ));

-- 2a. Composite dashboard indexes on trades.
CREATE INDEX "trades_sellerId_state_idx" ON "trades"("sellerId", "state");
CREATE INDEX "trades_buyerId_state_idx" ON "trades"("buyerId", "state");

-- 2b. Chain-verification read-path index; the composite supersedes the
--     plain (passportId) index for both filter and order-by.
CREATE INDEX "ledger_entries_passportId_createdAt_idx"
    ON "ledger_entries"("passportId", "createdAt");
DROP INDEX "ledger_entries_passportId_idx";

-- 3. Defensive DB-level updatedAt maintenance.
CREATE OR REPLACE FUNCTION "set_updated_at"() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."updatedAt" = now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER "trg_users_set_updated_at"
    BEFORE UPDATE ON "users"
    FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();

CREATE TRIGGER "trg_watches_set_updated_at"
    BEFORE UPDATE ON "watches"
    FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();

CREATE TRIGGER "trg_passports_set_updated_at"
    BEFORE UPDATE ON "passports"
    FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();

CREATE TRIGGER "trg_trades_set_updated_at"
    BEFORE UPDATE ON "trades"
    FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();
