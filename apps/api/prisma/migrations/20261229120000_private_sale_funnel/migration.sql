-- AlterTable
ALTER TABLE "PrivateSale" ADD COLUMN     "guestJoinedOnce" BOOLEAN NOT NULL DEFAULT false;

-- Sales a guest has joined already: a later guest is no first join.
UPDATE "PrivateSale" SET "guestJoinedOnce" = true WHERE "guestJoinedAt" IS NOT NULL;
