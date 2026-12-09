CREATE TABLE "ReconciliationReview" (
    "id" TEXT NOT NULL,
    "sourceKind" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "sourceStatus" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "actorEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReconciliationReview_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ReconciliationReview_sourceKind_sourceId_createdAt_idx"
ON "ReconciliationReview"("sourceKind", "sourceId", "createdAt");

CREATE INDEX "ReconciliationReview_createdAt_idx"
ON "ReconciliationReview"("createdAt");
