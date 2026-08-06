/*
  Warnings:

  - You are about to drop the column `idempotencyKey` on the `trades` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "trades_idempotencyKey_key";

-- AlterTable
ALTER TABLE "trades" DROP COLUMN "idempotencyKey";

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "tradeId" TEXT NOT NULL,
    "requestBodyHash" TEXT NOT NULL,
    "responseBody" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_idempotencyKey_key" ON "idempotency_keys"("idempotencyKey");

-- CreateIndex (partial unique index: at most one non-terminal Trade per watch)
CREATE UNIQUE INDEX "trades_active_watch_key" ON "trades"("watchId")
    WHERE "state" NOT IN ('RELEASED', 'REFUNDED_PRE_SHIP', 'REFUNDED_POST_DELIVERY', 'EXPIRED', 'CANCELLED', 'LOST_IN_TRANSIT', 'AUTH_FAILED');

-- AddForeignKey
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_tradeId_fkey" FOREIGN KEY ("tradeId") REFERENCES "trades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
