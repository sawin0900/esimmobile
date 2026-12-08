CREATE TABLE "PallyWebhookEvent" (
    "id" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "orderId" TEXT,
    "providerId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PallyWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PallyWebhookEvent_eventKey_key" ON "PallyWebhookEvent"("eventKey");
CREATE INDEX "PallyWebhookEvent_kind_orderId_idx" ON "PallyWebhookEvent"("kind", "orderId");
CREATE INDEX "PallyWebhookEvent_providerId_idx" ON "PallyWebhookEvent"("providerId");
