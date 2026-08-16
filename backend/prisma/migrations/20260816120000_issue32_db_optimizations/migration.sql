-- Reconstructed to match the local development database. This migration was
-- created and applied by an earlier local session but never committed to the
-- repository; the SQL below reproduces the exact schema it produced so the
-- migration history and the live database stay in sync (issue #65 cleanup).
-- It adds query-path indexes for buyer/seller trade lookups and for passport
-- chain reads ordered by createdAt.

-- CreateIndex
CREATE INDEX "trades_buyerId_state_idx" ON "trades"("buyerId", "state");

-- CreateIndex
CREATE INDEX "trades_sellerId_state_idx" ON "trades"("sellerId", "state");

-- CreateIndex
CREATE INDEX "ledger_entries_passportId_createdAt_idx" ON "ledger_entries"("passportId", "createdAt");

-- DropIndex
DROP INDEX "ledger_entries_passportId_idx";
