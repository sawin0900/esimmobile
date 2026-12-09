import type { PrismaClient } from "@prisma/client";
import { prisma } from "./auth";
import type { FulfillmentOrder } from "./foxreload-fulfillment";

/**
 * PostgreSQL-backed atomic state transitions for the FoxReload coordinator.
 * updateMany acts as compare-and-set; only one worker can claim each phase.
 */
export function createPrismaFulfillmentStore(db: PrismaClient = prisma) {
  return {
    async getLocalOrder(orderId: string): Promise<FulfillmentOrder | null> {
      const row = await db.order.findUnique({
        where: { id: orderId },
        include: { payment: true },
      });
      if (!row) return null;
      return {
        id: row.id,
        status: row.status,
        paymentStatus: row.payment?.status ?? "MISSING",
        orderTotal: row.total?.toString() ?? null,
        paymentAmount: row.payment?.amount?.toString() ?? null,
        productId: row.productId,
        quantity: row.quantity,
        foxReloadOrderId: row.foxReloadOrderId,
        fulfillmentStatus: row.fulfillmentStatus,
      };
    },

    async claimCreation(orderId: string): Promise<boolean> {
      const result = await db.order.updateMany({
        where: { id: orderId, status: "paid", fulfillmentStatus: { in: ["NOT_STARTED", "QUEUED"] }, foxReloadOrderId: null, payment: { is: { status: "PAID" } } },
        data: { fulfillmentStatus: "CREATING", fulfillmentError: null, fulfillmentUpdatedAt: new Date() },
      });
      return result.count === 1;
    },

    async saveSupplierOrderId(orderId: string, supplierOrderId: string): Promise<void> {
      const result = await db.order.updateMany({
        where: { id: orderId, status: "paid", fulfillmentStatus: "CREATING", foxReloadOrderId: null, payment: { is: { status: "PAID" } } },
        data: { foxReloadOrderId: supplierOrderId, fulfillmentUpdatedAt: new Date() },
      });
      if (result.count !== 1) throw new Error("Could not safely persist supplier order ID");
    },

    async claimSupplierPayment(orderId: string): Promise<boolean> {
      const result = await db.order.updateMany({
        where: { id: orderId, status: "paid", fulfillmentStatus: "ORDER_CREATED", foxReloadOrderId: { not: null }, payment: { is: { status: "PAID" } } },
        data: { fulfillmentStatus: "PAYING", fulfillmentError: null, fulfillmentUpdatedAt: new Date() },
      });
      return result.count === 1;
    },

    async markState(orderId: string, state: string, safeError?: string): Promise<void> {
      await db.order.update({
        where: { id: orderId },
        data: {
          fulfillmentStatus: state,
          fulfillmentError: safeError ?? null,
          fulfillmentUpdatedAt: new Date(),
        },
      });
    },
  };
}
