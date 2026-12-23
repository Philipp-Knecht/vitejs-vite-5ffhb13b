-- CreateTable
CREATE TABLE "PrivateSale" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "ownerSide" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "inviteTokenHash" TEXT,
    "inviteExpiresAt" TIMESTAMP(3),
    "guestTokenHash" TEXT,
    "guestJoinedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrivateSale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PrivateSale_inviteTokenHash_key" ON "PrivateSale"("inviteTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "PrivateSale_guestTokenHash_key" ON "PrivateSale"("guestTokenHash");

-- CreateIndex
CREATE INDEX "PrivateSale_ownerId_createdAt_idx" ON "PrivateSale"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "PrivateSale_completedAt_idx" ON "PrivateSale"("completedAt");

-- CreateIndex
CREATE INDEX "PrivateSale_lastActivityAt_idx" ON "PrivateSale"("lastActivityAt");

-- AddForeignKey
ALTER TABLE "PrivateSale" ADD CONSTRAINT "PrivateSale_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

