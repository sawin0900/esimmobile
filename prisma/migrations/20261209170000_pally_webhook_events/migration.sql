CREATE TABLE "PallyWebhookEvent" (
  "id" TEXT NOT NULL,
  "orderId" TEXT,
  "transactionId" TEXT,
  "callbackStatus" TEXT,
  "verificationStatus" TEXT NOT NULL DEFAULT 'RECEIVED',
  "reason" TEXT,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  "payload" JSONB NOT NULL,
  CONSTRAINT "PallyWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PallyWebhookEvent_verificationStatus_receivedAt_idx"
  ON "PallyWebhookEvent"("verificationStatus", "receivedAt");
CREATE INDEX "PallyWebhookEvent_orderId_receivedAt_idx"
  ON "PallyWebhookEvent"("orderId", "receivedAt");
