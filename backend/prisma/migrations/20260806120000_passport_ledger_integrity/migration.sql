-- Passport ledger integrity (issue #6) applied on top of the develop lineage.
--
-- 1. eventId is a caller-supplied idempotency key, unique across the whole
--    ledger, so a retried append returns the original row instead of
--    double-writing.
-- 2. The unique (passportId, prevHash) index makes a chain fork structurally
--    impossible: a second entry chained to the same tail cannot be inserted.
-- 3. The passport FK is narrowed to RESTRICT so deleting a passport can never
--    silently drop ledger history (the append-only trigger blocks it anyway).
-- 4. The append-only trigger makes UPDATE and DELETE on ledger_entries fail.

-- AlterTable
ALTER TABLE "ledger_entries" ADD COLUMN "eventId" TEXT;

UPDATE "ledger_entries" SET "eventId" = gen_random_uuid() WHERE "eventId" IS NULL;

ALTER TABLE "ledger_entries" ALTER COLUMN "eventId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "ledger_entries_eventId_key" ON "ledger_entries"("eventId");

-- CreateIndex (anti-fork: one entry per (passportId, prevHash))
CREATE UNIQUE INDEX "ledger_entries_passportId_prevHash_key" ON "ledger_entries"("passportId", "prevHash");

-- AlterForeignKey (CASCADE -> RESTRICT)
ALTER TABLE "ledger_entries" DROP CONSTRAINT "ledger_entries_passportId_fkey";

ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_passportId_fkey" FOREIGN KEY ("passportId") REFERENCES "passports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Append-only trigger
CREATE OR REPLACE FUNCTION prevent_ledger_entries_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'ledger_entries is append-only: UPDATE and DELETE are not permitted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_ledger_entries_append_only
BEFORE UPDATE OR DELETE ON "ledger_entries"
FOR EACH ROW EXECUTE FUNCTION prevent_ledger_entries_mutation();
