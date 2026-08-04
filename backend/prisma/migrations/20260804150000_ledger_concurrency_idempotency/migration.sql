-- Serialize appends per passport and make appends idempotent.
-- 1. eventId is a caller-supplied idempotency key, unique across the whole ledger,
--    so a retried append returns the original row instead of double-writing.
-- 2. The unique (passportId, prevHash) index makes a chain fork structurally
--    impossible: a second entry chained to the same tail cannot be inserted.
-- 3. The passport FK is narrowed to RESTRICT so deleting a passport can never
--    silently drop ledger history (the append-only trigger would block it anyway).

ALTER TABLE "ledger_entries" ADD COLUMN "eventId" TEXT;

UPDATE "ledger_entries" SET "eventId" = gen_random_uuid() WHERE "eventId" IS NULL;

ALTER TABLE "ledger_entries" ALTER COLUMN "eventId" SET NOT NULL;

CREATE UNIQUE INDEX "ledger_entries_eventId_key" ON "ledger_entries"("eventId");

CREATE UNIQUE INDEX "ledger_entries_passportId_prevHash_key" ON "ledger_entries"("passportId", "prevHash");

ALTER TABLE "ledger_entries" DROP CONSTRAINT "ledger_entries_passportId_fkey";

ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_passportId_fkey" FOREIGN KEY ("passportId") REFERENCES "passports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
