-- AlterTable
ALTER TABLE "PrivateSale" ADD COLUMN     "buyerQuestions" JSONB,
ADD COLUMN     "buyerQuestionsAt" TIMESTAMP(3),
ADD COLUMN     "sellerReplies" JSONB,
ADD COLUMN     "sellerRepliesAt" TIMESTAMP(3);
