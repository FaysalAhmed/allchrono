-- AlterTable
ALTER TABLE "trades"
    ADD COLUMN "buyerFundedAmount" DECIMAL(12, 2),
    ADD COLUMN "disputeReason" TEXT,
    ADD COLUMN "shipmentSlaDeadline" TIMESTAMP(3);
