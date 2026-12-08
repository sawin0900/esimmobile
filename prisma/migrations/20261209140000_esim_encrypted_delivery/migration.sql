ALTER TABLE "Esim"
  DROP COLUMN "iccid",
  ADD COLUMN "remoteItemId" TEXT,
  ADD COLUMN "encryptedPayload" TEXT,
  ADD COLUMN "encryptionIv" TEXT,
  ADD COLUMN "encryptionAuthTag" TEXT;

CREATE UNIQUE INDEX "Esim_remoteItemId_key" ON "Esim"("remoteItemId");
CREATE INDEX "Esim_userId_createdAt_idx" ON "Esim"("userId", "createdAt");
