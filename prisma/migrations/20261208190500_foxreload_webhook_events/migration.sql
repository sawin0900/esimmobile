CREATE TABLE "FoxReloadWebhookEvent" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "remoteOrderId" TEXT,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3),
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "processedAt" TIMESTAMP(3),
    "lastError" TEXT,
    CONSTRAINT "FoxReloadWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FoxReloadWebhookEvent_status_receivedAt_idx"
ON "FoxReloadWebhookEvent"("status", "receivedAt");
