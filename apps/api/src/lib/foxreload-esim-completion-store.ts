import { isFullPayment } from "./full-payment";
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
        orderTotal: row.total?.toString() ?? null,
        paymentAmount: row.payment?.amount?.toString() ?? null,
        foxReloadOrderId: row.foxReloadOrderId,
        fulfillmentStatus: row.fulfillmentStatus,
      };
    },

    getSupplierOrder,

    async saveDeliveries(input) {
      await db.$transaction(async tx => {
        // Serialize delivery with refund processing by locking the shared payment row.
        const payment = await tx.payment.findUnique({
          where: { orderId: input.orderId },
          select: { id: true },
        });
        if (!payment) throw new Error("Full customer payment is no longer confirmed for this order");
        await tx.$queryRaw`SELECT "id" FROM "Payment" WHERE "id" = ${payment.id} FOR UPDATE`;
        const current = await tx.order.findUnique({
          where: { id: input.orderId },
          include: { payment: true },
        });
        if (!current || current.userId !== input.userId ||
            !(current.status === "paid" || (current.status === "completed" && current.fulfillmentStatus === "DELIVERED")) ||
            current.payment?.status !== "PAID" ||
            !["SUPPLIER_PAID", "DELIVERED"].includes(current.fulfillmentStatus) ||
            !isFullPayment(current.total?.toString() ?? null, current.payment?.amount?.toString() ?? null)) {
          throw new Error("Full customer payment is no longer confirmed for this order");
        }
        // A retry after the delivery transaction committed but before the webhook
        // event was marked PROCESSED is idempotent: validate and reuse existing eSIMs.
        if (current.status === "paid") {
          const claim = await tx.order.updateMany({
            where: {
              id: input.orderId,
              userId: input.userId,
              status: "paid",
              fulfillmentStatus: { in: ["SUPPLIER_PAID", "DELIVERED"] },
              payment: { is: { status: "PAID" } },
            },
            data: { status: "completed", fulfillmentStatus: "DELIVERED", fulfillmentError: null, fulfillmentUpdatedAt: new Date() },
          });
          if (claim.count !== 1) throw new Error("Order payment changed before eSIM delivery");
        }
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
