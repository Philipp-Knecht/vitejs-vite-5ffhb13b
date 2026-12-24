-- AlterTable
ALTER TABLE "PrivateSale" ADD COLUMN     "buyerHandover" JSONB,
ADD COLUMN     "buyerHandoverAt" TIMESTAMP(3),
ADD COLUMN     "sellerHandover" JSONB,
ADD COLUMN     "sellerHandoverAt" TIMESTAMP(3);
