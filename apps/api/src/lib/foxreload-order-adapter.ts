import type { FoxReloadEsimOrder } from "./esim-secrets";
ALTER TABLE "Esim"
  ADD COLUMN "remoteItemId" TEXT,
  ADD COLUMN "encryptedPayload" TEXT,
  ADD COLUMN "encryptionIv" TEXT,
  ADD COLUMN "encryptionAuthTag" TEXT;

CREATE UNIQUE INDEX "Esim_remoteItemId_key" ON "Esim"("remoteItemId");
CREATE INDEX "Esim_userId_createdAt_idx" ON "Esim"("userId", "createdAt");

export function normalizeFoxReloadOrderDetails(input: unknown): FoxReloadEsimOrder {
  const root = record(input);
  const candidate = root?.data ?? input;
  const order = record(candidate);
  if (!order || typeof order.id !== "string" || !Array.isArray(order.items)) {
    throw new Error("FoxReload order detail response is malformed");
  }
  return order as unknown as FoxReloadEsimOrder;
}
