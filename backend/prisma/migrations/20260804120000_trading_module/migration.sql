-- AlterTable
ALTER TABLE "trades"
    ADD COLUMN "buyerFundedAmount" DECIMAL(12, 2),
    ADD COLUMN "disputeReason" TEXT,
    ADD COLUMN "shipmentSlaDeadline" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "trades_active_watch_key" ON "trades"("watchId")
    WHERE "state" NOT IN ('RELEASED', 'REFUNDED_PRE_SHIP', 'REFUNDED_POST_DELIVERY', 'EXPIRED', 'CANCELLED', 'LOST_IN_TRANSIT', 'AUTH_FAILED');
