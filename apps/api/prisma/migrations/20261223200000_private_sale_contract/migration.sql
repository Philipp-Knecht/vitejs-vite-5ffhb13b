-- AlterTable
ALTER TABLE "PrivateSale" ADD COLUMN     "buyerPart" JSONB,
ADD COLUMN     "buyerPartAt" TIMESTAMP(3),
ADD COLUMN     "sellerPart" JSONB,
ADD COLUMN     "sellerPartAt" TIMESTAMP(3);

