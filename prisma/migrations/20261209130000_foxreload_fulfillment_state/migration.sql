ALTER TABLE "Order"
ADD COLUMN "fulfillmentStatus" TEXT NOT NULL DEFAULT 'NOT_STARTED',
ADD COLUMN "fulfillmentError" TEXT,
ADD COLUMN "fulfillmentUpdatedAt" TIMESTAMP(3);

CREATE INDEX "Order_fulfillmentStatus_fulfillmentUpdatedAt_idx"
ON "Order"("fulfillmentStatus", "fulfillmentUpdatedAt");
