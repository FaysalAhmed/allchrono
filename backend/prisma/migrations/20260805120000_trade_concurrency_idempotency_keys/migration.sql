-- Enforce the remaining trade invariants at the database level.
--
-- 1. At most one non-terminal Trade per watch. The previous schema only had a
--    non-unique (watchId, state) index, so the invariant rested solely on the
--    application check. The partial unique index makes a second non-terminal
--    trade for the same watch structurally impossible; the application check
--    stays as the friendly first line of defence and maps violations to 409.
-- 2. Escrow-funding idempotency. trades.idempotencyKey only recorded a
--    per-trade key and could not express the "same key + different body -> 409"
--    contract because no request hash was stored. It is superseded by the
--    dedicated idempotency_keys table (key, trade, request body hash, cached
--    response) as specified in docs/requirements/database-schema.md.

-- DropIndex
DROP INDEX "trades_idempotencyKey_key";

-- AlterTable
ALTER TABLE "trades" DROP COLUMN "idempotencyKey";

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "requestBodyHash" VARCHAR(64) NOT NULL,
    "responseBody" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tradeId" TEXT NOT NULL,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_key_key" ON "idempotency_keys"("key");

-- CreateIndex (partial unique: one non-terminal Trade per watch)
CREATE UNIQUE INDEX "idx_trades_active_watch"
ON "trades"("watchId")
WHERE "state" NOT IN ('RELEASED', 'REFUNDED_PRE_SHIP', 'REFUNDED_POST_DELIVERY', 'EXPIRED', 'CANCELLED', 'LOST_IN_TRANSIT', 'AUTH_FAILED');

-- AddForeignKey
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_tradeId_fkey" FOREIGN KEY ("tradeId") REFERENCES "trades"("id") ON DELETE CASCADE ON UPDATE CASCADE;
