-- DropForeignKey
ALTER TABLE "idempotency_keys" DROP CONSTRAINT "idempotency_keys_tradeId_fkey";

-- AlterTable
ALTER TABLE "watches" ADD COLUMN     "bezel" TEXT,
ADD COLUMN     "boxAndPapers" BOOLEAN DEFAULT false,
ADD COLUMN     "braceletMaterial" TEXT,
ADD COLUMN     "caliber" TEXT,
ADD COLUMN     "caseDiameter" TEXT,
ADD COLUMN     "caseMaterial" TEXT,
ADD COLUMN     "dialColor" TEXT,
ADD COLUMN     "movement" TEXT,
ADD COLUMN     "powerReserve" TEXT,
ADD COLUMN     "waterResistance" TEXT,
ADD COLUMN     "yearOfProduction" INTEGER;

-- AddForeignKey
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_tradeId_fkey" FOREIGN KEY ("tradeId") REFERENCES "trades"("id") ON DELETE CASCADE ON UPDATE CASCADE;
