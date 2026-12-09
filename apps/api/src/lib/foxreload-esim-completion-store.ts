import type { PrismaClient } from "@prisma/client";
import { prisma } from "./auth";
import type { EsimCompletionDependencies } from "./foxreload-esim-completion";
import type { FoxReloadEsimOrder } from "./esim-secrets";

export function createPrismaEsimCompletionStore(
  getSupplierOrder: (remoteOrderId: string) => Promise<FoxReloadEsimOrder>,
  db: PrismaClient = prisma,
): EsimCompletionDependencies {
  return {
    async getEvent(eventId) {
      const row = await db.foxReloadWebhookEvent.findUnique({ where: { id: eventId } });
      if (!row) return null;
      return {
        id: row.id,
        remoteOrderId: row.remoteOrderId,
        idempotencyKey: row.idempotencyKey,
        status: row.status,
      };
    },

    async claimEvent(eventId) {
      const result = await db.foxReloadWebhookEvent.updateMany({
        where: {
          id: eventId,
          OR: [
            { status: "RECEIVED" },
            { status: "PROCESSING", processingStartedAt: { lt: new Date(Date.now() - 5 * 60 * 1000) } },
          ],
        },
        data: { status: "PROCESSING", processingStartedAt: new Date(), lastError: null },
      });
      return result.count === 1;
    },

    async getLocalOrder(localOrderId) {
      const row = await db.order.findUnique({
        where: { id: localOrderId },
        include: { payment: true },
      });
      if (!row) return null;
      return {
        id: row.id,
        userId: row.userId,
        productId: row.productId,
        quantity: row.quantity,
        status: row.status,
        paymentStatus: row.payment?.status ?? "MISSING",
        foxReloadOrderId: row.foxReloadOrderId,
        fulfillmentStatus: row.fulfillmentStatus,
      };
    },

    getSupplierOrder,

    async saveDeliveries(input) {
      await db.$transaction(async tx => {
        for (const delivery of input.deliveries) {
          const existing = await tx.esim.findUnique({ where: { remoteItemId: delivery.remoteItemId } });
          if (existing) {
            if (existing.orderId !== input.orderId || existing.userId !== input.userId) {
              throw new Error("eSIM remote item is already assigned to a different customer order");
            }
            continue;
          }
          await tx.esim.create({
            data: {
              orderId: input.orderId,
              userId: input.userId,
              remoteItemId: delivery.remoteItemId,
              encryptedPayload: delivery.encryptedPayload,
              encryptionIv: delivery.encryptionIv,
              encryptionAuthTag: delivery.encryptionAuthTag,
              status: "active",
            },
          });
        }
        await tx.order.update({
          where: { id: input.orderId },
          data: { status: "completed", fulfillmentStatus: "DELIVERED", fulfillmentError: null, fulfillmentUpdatedAt: new Date() },
        });
      });
    },

    async markEventProcessed(eventId) {
      await db.foxReloadWebhookEvent.update({
        where: { id: eventId },
        data: { status: "PROCESSED", processedAt: new Date(), processingStartedAt: null, lastError: null },
      });
    },

    async markEventFailed(eventId, safeError) {
      await db.foxReloadWebhookEvent.update({
        where: { id: eventId },
        data: { status: "REVIEW", processingStartedAt: null, lastError: safeError },
      });
    },
  };
}
