import { verifyPallyRefundPostbackSignature } from "../services/pally";

export type PallyRefundPaymentRecord = {
  id: string;
  orderId: string;
  amount: string;
  currency: string;
  pallyBillId: string | null;
  status: string;
};

export type PallyRefundWebhookDependencies = {
  apiToken: string;
  getPaymentByOrderId(orderId: string): Promise<PallyRefundPaymentRecord | null>;
  getPaymentByBillId(billId: string): Promise<PallyRefundPaymentRecord | null>;
  getRefundStatus(refundId: string): Promise<unknown>;
  markRefund(paymentId: string, refundAmount: string, refundId: string): Promise<"REFUNDED" | "REFUND_REVIEW" | "ALREADY_PROCESSED">;
};

function field(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizedAmount(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const raw = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  return `${whole}.${fraction.padEnd(2, "0")}`;
}

function cents(value: string): bigint {
  const [whole, fraction] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction);
}

/** Verifies the signed refund postback against Pally's refund-status API before local state changes. */
export async function confirmPallyRefundPostback(
  fields: Record<string, unknown>,
  deps: PallyRefundWebhookDependencies,
): Promise<{ accepted: boolean; reason: string }> {
  if (!verifyPallyRefundPostbackSignature(fields, deps.apiToken)) {
    return { accepted: false, reason: "invalid_signature" };
  }
  const refundId = field(fields.Id);
  const orderId = field(fields.InvId);
  const billId = field(fields.BillId);
  const paymentId = field(fields.PaymentId);
  const callbackStatus = field(fields.Status).toUpperCase();
  const amount = normalizedAmount(fields.Amount);
  const currency = field(fields.Currency).toUpperCase();
  if (!refundId || !billId || !paymentId || !callbackStatus || !amount || !currency) {
    return { accepted: false, reason: "invalid_fields" };
  }
  if (callbackStatus !== "SUCCESS") {
    if (callbackStatus === "FAIL") return { accepted: true, reason: "refund_failed" };
    return { accepted: false, reason: "refund_not_final" };
  }

  const payment = orderId ? await deps.getPaymentByOrderId(orderId) : await deps.getPaymentByBillId(billId);
  if (!payment || !payment.pallyBillId || (orderId && payment.orderId !== orderId)) return { accepted: false, reason: "payment_not_found" };
  const originalAmount = normalizedAmount(payment.amount);
  if (payment.pallyBillId !== billId || payment.currency.toUpperCase() !== currency ||
      !originalAmount || cents(amount) <= 0n) {
    return { accepted: false, reason: "refund_payment_mismatch" };
  }

  const remote = await deps.getRefundStatus(refundId);
  if (!remote || typeof remote !== "object") return { accepted: false, reason: "invalid_remote_refund" };
  const item = remote as Record<string, unknown>;
  const remoteAmount = normalizedAmount(item.amount);
  const remoteCurrency = field(item.currency).toUpperCase();
  if (item.success !== true || field(item.id) !== refundId || field(item.status).toUpperCase() !== "SUCCESS" ||
      field(item.entity_type).toLowerCase() !== "payment" || field(item.entity_id) !== paymentId ||
      remoteAmount !== amount || remoteCurrency !== currency) {
    return { accepted: false, reason: "remote_refund_not_confirmed" };
  }

  if (cents(amount) > cents(originalAmount)) return { accepted: false, reason: "refund_amount_exceeds_payment" };
  const state = await deps.markRefund(payment.id, amount, refundId);
  return { accepted: true, reason: state === "ALREADY_PROCESSED" ? "already_processed" :
    state === "REFUNDED" ? "refunded" : "refund_review" };
}


/**
 * Classifies a refund callback after the payment has already left PAID.
 * A completed payment alone is not proof that this particular refund ID was handled.
 */
export function classifyPallyRefundReplay(
  paymentStatus: string,
  matchingRefundEventRecorded: boolean,
): "ALREADY_PROCESSED" | "REFUND_REVIEW" | null {
  if (paymentStatus === "REFUNDED") {
    return matchingRefundEventRecorded ? "ALREADY_PROCESSED" : "REFUND_REVIEW";
  }
  if (paymentStatus === "REFUND_REVIEW") return "REFUND_REVIEW";
  return null;
}
