-- AlterTable
ALTER TABLE "PrivateSale" ADD COLUMN     "buyerChecklist" JSONB,
ADD COLUMN     "buyerChecklistAt" TIMESTAMP(3),
ADD COLUMN     "sellerChecklist" JSONB,
ADD COLUMN     "sellerChecklistAt" TIMESTAMP(3);
