-- CreateTable
CREATE TABLE "ModelDemand" (
    "key" TEXT NOT NULL,
    "makeId" TEXT NOT NULL,
    "modelId" TEXT,
    "model" TEXT NOT NULL,
    "asked" INTEGER NOT NULL DEFAULT 0,
    "searched" INTEGER NOT NULL DEFAULT 0,
    "analysed" INTEGER NOT NULL DEFAULT 0,
    "firstDay" TEXT NOT NULL,
    "lastDay" TEXT NOT NULL,

    CONSTRAINT "ModelDemand_pkey" PRIMARY KEY ("key")
);
