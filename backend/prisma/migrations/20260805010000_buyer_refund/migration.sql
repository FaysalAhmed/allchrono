-- CreateTable
CREATE TABLE "buyer_refunds" (
    "id" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "refundedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tradeId" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,

    CONSTRAINT "buyer_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "buyer_refunds_tradeId_key" ON "buyer_refunds"("tradeId");

-- AddForeignKey
ALTER TABLE "buyer_refunds" ADD CONSTRAINT "buyer_refunds_tradeId_fkey" FOREIGN KEY ("tradeId") REFERENCES "trades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buyer_refunds" ADD CONSTRAINT "buyer_refunds_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
