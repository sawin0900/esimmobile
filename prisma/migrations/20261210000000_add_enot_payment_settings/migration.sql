ALTER TABLE "Payment"
  ADD COLUMN "enotInvoiceId" TEXT,
  ADD COLUMN "enotPaymentUrl" TEXT,
  ADD COLUMN "enotService" TEXT,
  ADD COLUMN "enotCredited" DECIMAL(12,2),
  ADD COLUMN "enotCommissionAmount" DECIMAL(12,2),
  ADD COLUMN "enotPayTime" TIMESTAMP(3);

CREATE UNIQUE INDEX "Payment_enotInvoiceId_key" ON "Payment"("enotInvoiceId");

CREATE TABLE "EnotPaymentSettings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "enabledServices" JSONB NOT NULL DEFAULT '[]',
  "updatedByEmail" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnotPaymentSettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EnotWebhookEvent" (
  "id" TEXT NOT NULL,
  "invoiceId" TEXT,
  "orderId" TEXT,
  "callbackStatus" TEXT,
  "signatureValid" BOOLEAN NOT NULL DEFAULT false,
  "processingStatus" TEXT NOT NULL DEFAULT 'RECEIVED',
  "reason" TEXT,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  "payload" JSONB NOT NULL,
  CONSTRAINT "EnotWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EnotWebhookEvent_processingStatus_receivedAt_idx" ON "EnotWebhookEvent"("processingStatus", "receivedAt");
CREATE INDEX "EnotWebhookEvent_invoiceId_receivedAt_idx" ON "EnotWebhookEvent"("invoiceId", "receivedAt");
CREATE INDEX "EnotWebhookEvent_orderId_receivedAt_idx" ON "EnotWebhookEvent"("orderId", "receivedAt");
