import type { PrismaClient } from "@prisma/client";
import { prisma } from "./auth";

type EnotPaidInput = { credited: string | null; payTime: string | null };

/**
 * Atomically confirms an ENOT payment and queues the paid order for the
 * existing FoxReload fulfillment worker. This deliberately does not call
 * FoxReload or perform supplier-side operations in the webhook request.
 */
export function createEnotMarkPaidHandler(db: PrismaClient = prisma) {
  return async (paymentId: string, input: EnotPaidInput): Promise<void> => {
    await db.$transaction(async tx => {
      const payment = await tx.payment.findUnique({ where: { id: paymentId } });
      if (!payment || payment.provider !== "ENOT") throw new Error("ENOT payment not found");

      if (payment.status === "PAID") {
        // Repair legacy paid orders that were never queued by the previous
        // webhook handler. Never reset an order already being fulfilled or
        // one with a supplier order ID.
        await tx.order.updateMany({
          where: {
            id: payment.orderId,
            status: "paid",
            fulfillmentStatus: "NOT_STARTED",
            foxReloadOrderId: null,
            payment: { is: { status: "PAID" } },
          },
          data: {
            fulfillmentStatus: "QUEUED",
            fulfillmentError: null,
            fulfillmentUpdatedAt: new Date(),
          },
        });
        return;
      }

      const commission = input.credited === null
        ? null
        : Math.max(0, Number(payment.amount.toString()) - Number(input.credited)).toFixed(2);
      const updated = await tx.payment.updateMany({
        where: { id: paymentId, provider: "ENOT", status: { in: ["CREATING", "PENDING", "BILL_CREATE_UNKNOWN"] } },
        data: {
          status: "PAID",
          enotCredited: input.credited,
          enotCommissionAmount: commission,
          enotPayTime: input.payTime,
          paidAt: new Date(),
        },
      });
      if (updated.count === 0) {
        const current = await tx.payment.findUnique({ where: { id: paymentId } });
        if (current?.status === "PAID") {
          await tx.order.updateMany({
            where: {
              id: payment.orderId,
              status: "paid",
              fulfillmentStatus: "NOT_STARTED",
              foxReloadOrderId: null,
              payment: { is: { status: "PAID" } },
            },
            data: {
              fulfillmentStatus: "QUEUED",
              fulfillmentError: null,
              fulfillmentUpdatedAt: new Date(),
            },
          });
          return;
        }
        throw new Error("ENOT payment state changed during webhook processing");
      }
      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          status: "paid",
          fulfillmentStatus: "QUEUED",
          fulfillmentError: null,
          fulfillmentUpdatedAt: new Date(),
        },
      });
    });
  };
}
