import { verifyEnotWebhookSignature } from "../services/enot";

export type EnotPaymentRecord = {
  id: string;
  orderId: string;
  provider: string;
  amount: string;
  currency: string;
  invoiceId: string | null;
  status: string;
};

export type EnotWebhookDependencies = {
  verifySignature(payload: unknown, signature: unknown): boolean;
  getPaymentByOrderId(orderId: string): Promise<EnotPaymentRecord | null>;
  markPaid(paymentId: string, input: { credited: string | null; payTime: string | null }): Promise<void>;
  markFailed(paymentId: string, status: "FAILED" | "EXPIRED"): Promise<void>;
  markRefund(paymentId: string, refundAmount: string | null): Promise<"REFUNDED" | "REFUND_REVIEW" | "ALREADY_PROCESSED">;
};

function field(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function amount(value: unknown): string | null {
  const raw = field(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  return whole + "." + fraction.padEnd(2, "0");
}

function parsePayTime(value: unknown): string | null {
  const raw = field(value);
  return raw ? raw.slice(0, 64) : null;
}

/** Verifies signed ENOT payment events and checks the local order before changing payment state. */
export async function confirmEnotWebhook(
  payload: Record<string, unknown>,
  signature: unknown,
  deps: EnotWebhookDependencies,
): Promise<{ accepted: boolean; reason: string }> {
  if (!deps.verifySignature(payload, signature)) return { accepted: false, reason: "invalid_signature" };

  const invoiceId = field(payload.invoice_id);
  const orderId = field(payload.order_id);
  const status = field(payload.status).toLowerCase();
  const currency = field(payload.currency).toUpperCase();
  const callbackAmount = amount(payload.amount);
  const type = Number(payload.type);
  const code = Number(payload.code);
  if (!invoiceId || !orderId || !status || !currency || !callbackAmount || !Number.isInteger(type)) {
    return { accepted: false, reason: "invalid_fields" };
  }

  const payment = await deps.getPaymentByOrderId(orderId);
  if (!payment || payment.provider !== "ENOT" || payment.invoiceId !== invoiceId) {
    return { accepted: false, reason: "payment_not_found_or_invoice_mismatch" };
  }
  if (payment.currency.toUpperCase() !== currency || amount(payment.amount) !== callbackAmount) {
    return { accepted: false, reason: "amount_or_currency_mismatch" };
  }

  if (status === "success" && type === 1 && code === 1) {
    if (payment.status === "PAID") {
      // Idempotently repair legacy paid orders that were never queued.
      await deps.markPaid(payment.id, {
        credited: amount(payload.credited),
        payTime: parsePayTime(payload.pay_time),
      });
      return { accepted: true, reason: "already_processed" };
    }
    if (!["CREATING", "PENDING", "BILL_CREATE_UNKNOWN"].includes(payment.status)) {
      return { accepted: false, reason: "payment_state_not_payable" };
    }
    await deps.markPaid(payment.id, {
      credited: amount(payload.credited),
      payTime: parsePayTime(payload.pay_time),
    });
    return { accepted: true, reason: "paid" };
  }

  if (status === "refund" && type === 2 && code === 20) {
    if (!["PAID", "REFUNDED", "REFUND_REVIEW"].includes(payment.status)) {
      return { accepted: false, reason: "refund_without_paid_payment" };
    }
    const result = await deps.markRefund(payment.id, amount(payload.refund_amount));
    return { accepted: true, reason: result === "REFUNDED" ? "refund_received" :
      result === "ALREADY_PROCESSED" ? "already_refunded" : "refund_review" };
  }

  if (status === "expired" && type === 1 && code === 31) {
    if (["CREATING", "PENDING", "BILL_CREATE_UNKNOWN"].includes(payment.status)) {
      await deps.markFailed(payment.id, "EXPIRED");
    }
    return { accepted: true, reason: "expired" };
  }

  if (status === "fail" && type === 1 && code === 32) {
    if (["CREATING", "PENDING", "BILL_CREATE_UNKNOWN"].includes(payment.status)) {
      await deps.markFailed(payment.id, "FAILED");
    }
    return { accepted: true, reason: "failed" };
  }

  return { accepted: false, reason: "unsupported_status_or_event_type" };
}

export function verifyEnotPayloadSignature(payload: unknown, signature: unknown, secret: string): boolean {
  return verifyEnotWebhookSignature(payload, signature, secret);
}
