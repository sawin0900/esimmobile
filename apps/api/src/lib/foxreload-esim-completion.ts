import { isFullPayment } from "./full-payment";
import { decryptEsimSecret, encryptEsimSecret, extractEsimDeliveries, type FoxReloadEsimOrder } from "./esim-secrets";

type LocalOrder = {
  id: string;
  userId: string;
  productId: string | null;
  quantity: number;
  status: string;
  paymentStatus: string;
  orderTotal: string | null;
  paymentAmount: string | null;
  foxReloadOrderId: string | null;
  fulfillmentStatus: string;
};

type CompletionEvent = {
  id: string;
  remoteOrderId: string | null;
  idempotencyKey: string | null;
  status: string;
};

export type EsimCompletionDependencies = {
  getEvent(eventId: string): Promise<CompletionEvent | null>;
  claimEvent(eventId: string): Promise<boolean>;
  getLocalOrder(localOrderId: string): Promise<LocalOrder | null>;
  getSupplierOrder(remoteOrderId: string): Promise<FoxReloadEsimOrder>;
  saveDeliveries(input: {
    orderId: string;
    userId: string;
    deliveries: Array<{ remoteItemId: string; encryptedPayload: string; encryptionIv: string; encryptionAuthTag: string }>;
  }): Promise<void>;
  markEventProcessed(eventId: string): Promise<void>;
  markEventFailed(eventId: string, safeError: string): Promise<void>;
};

export type EsimCompletionResult =
  | { state: "PROCESSED"; count: number }
  | { state: "ALREADY_PROCESSED" | "NOT_READY" | "REVIEW" };

/**
 * Processes a persisted, signature-verified order.completed event.
 * It independently re-fetches the supplier order, validates correlation and
 * the paid local order, then encrypts activation data before persistence.
 */
export async function processFoxReloadEsimCompletion(
  eventId: string,
  deps: EsimCompletionDependencies,
  encryptionKey?: string,
): Promise<EsimCompletionResult> {
  const event = await deps.getEvent(eventId);
  if (!event) throw new Error("Webhook event not found");
  if (event.status === "PROCESSED") return { state: "ALREADY_PROCESSED" };
  if (!await deps.claimEvent(eventId)) return { state: "NOT_READY" };
  if (!event.remoteOrderId || !event.idempotencyKey) {
    await deps.markEventFailed(eventId, "Missing supplier order correlation");
    return { state: "REVIEW" };
  }

  const order = await deps.getLocalOrder(event.idempotencyKey);
  if (!order || order.id !== event.idempotencyKey ||
      order.foxReloadOrderId !== event.remoteOrderId ||
      order.paymentStatus !== "PAID" ||
      !(order.status === "paid" || (order.status === "completed" && order.fulfillmentStatus === "DELIVERED")) ||
      !isFullPayment(order.orderTotal, order.paymentAmount) ||
      !["SUPPLIER_PAID", "DELIVERED"].includes(order.fulfillmentStatus)) {
    await deps.markEventFailed(eventId, "Local paid order correlation check failed");
    return { state: "REVIEW" };
  }

  let remote: FoxReloadEsimOrder;
  try {
    remote = await deps.getSupplierOrder(event.remoteOrderId);
    if (remote.id !== event.remoteOrderId || remote.idempotencyKey !== order.id ||
        remote.status !== "completed") {
      await deps.markEventFailed(eventId, "Supplier order is not completed or correlation does not match");
      return { state: "NOT_READY" };
    }
    const deliveries = extractEsimDeliveries(remote);
    const deliveredQuantity = deliveries.reduce((total, delivery) => total + delivery.quantity, 0);
    if (!order.productId || deliveries.some(delivery => delivery.productId !== order.productId) ||
        deliveredQuantity !== order.quantity) {
      await deps.markEventFailed(eventId, "Supplier product or quantity does not match the paid order");
      return { state: "REVIEW" };
    }
    const encrypted = deliveries.map(delivery => {
      const secret = encryptEsimSecret({
        activationCodes: delivery.activationCodes,
        iccid: delivery.iccid,
      }, encryptionKey);
      return {
        remoteItemId: delivery.remoteItemId,
        encryptedPayload: secret.ciphertext,
        encryptionIv: secret.iv,
        encryptionAuthTag: secret.authTag,
      };
    });
    await deps.saveDeliveries({ orderId: order.id, userId: order.userId, deliveries: encrypted });
    await deps.markEventProcessed(eventId);
    return { state: "PROCESSED", count: encrypted.length };
  } catch {
    await deps.markEventFailed(eventId, "Supplier completion data could not be validated or stored");
    return { state: "REVIEW" };
  }
}

export function decryptStoredEsim(payload: {
  encryptedPayload: string;
  encryptionIv: string;
  encryptionAuthTag: string;
}, encryptionKey?: string): { activationCodes: string[]; iccid: string } {
  const value = decryptEsimSecret<{ activationCodes: string[]; iccid: string }>({
    ciphertext: payload.encryptedPayload,
    iv: payload.encryptionIv,
    authTag: payload.encryptionAuthTag,
  }, encryptionKey);
  if (!Array.isArray(value.activationCodes) || value.activationCodes.some(code => typeof code !== "string") ||
      typeof value.iccid !== "string") {
    throw new Error("Stored eSIM secret payload is invalid");
  }
  return value;
}
