import { verifyPallyPostbackSignature } from "../services/pally";

export type PallyPaymentRecord = {
  id: string;
  orderId: string;
  amount: string;
  currency: string;
  pallyBillId: string | null;
  status: string;
  pallyTransactionId: string | null;
};

export type PallyWebhookDependencies = {
  apiToken: string;
  getPaymentByOrderId(orderId: string): Promise<PallyPaymentRecord | null>;
  getPaymentStatus(billId: string): Promise<unknown>;
  markPaid(paymentId: string, transactionId: string, paidAt: Date): Promise<void>;
};

function normalizeAmount(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const raw = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  return `${whole}.${fraction.padEnd(2, "0")}`;
}

function field(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Confirms a Pally callback against the Pally API before changing local payment state.
 * This function never creates or pays a FoxReload order.
 */
export async function confirmPallyPostback(
  fields: Record<string, unknown>,
  deps: PallyWebhookDependencies,
): Promise<{ accepted: boolean; reason: string }> {
  if (!verifyPallyPostbackSignature(fields, deps.apiToken)) {
    return { accepted: false, reason: "invalid_signature" };
  }

  const orderId = field(fields.InvId);
  const callbackStatus = field(fields.Status).toUpperCase();
  if (!orderId || !callbackStatus) return { accepted: false, reason: "invalid_fields" };
  if (callbackStatus !== "SUCCESS") {
    return { accepted: true, reason: "non_success_status" };
  }
  const transactionId = field(fields.TrsId);
  const callbackAmount = normalizeAmount(fields.OutSum);
  const callbackCurrency = field(fields.CurrencyIn).toUpperCase();
  if (!transactionId || !callbackAmount || !callbackCurrency) {
    return { accepted: false, reason: "invalid_fields" };
  }

  const payment = await deps.getPaymentByOrderId(orderId);
  if (!payment || !payment.pallyBillId) return { accepted: false, reason: "payment_not_found" };
  if (normalizeAmount(payment.amount) !== callbackAmount || payment.currency.toUpperCase() !== callbackCurrency) {
    return { accepted: false, reason: "callback_amount_or_currency_mismatch" };
  }
  if (payment.status === "PAID") {
    return { accepted: payment.pallyTransactionId === transactionId, reason: "already_processed" };
  }
  if (!["CREATING", "PENDING", "BILL_CREATE_UNKNOWN"].includes(payment.status)) {
    return { accepted: false, reason: "payment_state_not_payable" };
  }

  const remote = await deps.getPaymentStatus(payment.pallyBillId);
  if (!remote || typeof remote !== "object") return { accepted: false, reason: "invalid_remote_status" };
  const status = field((remote as any).status).toUpperCase();
  const remoteOrderId = field((remote as any).order_id);
  const remoteAmount = normalizeAmount((remote as any).amount);
  const remoteCurrency = field((remote as any).currency_in).toUpperCase();

  if (status !== "SUCCESS" || remoteOrderId !== payment.orderId ||
      remoteAmount !== normalizeAmount(payment.amount) || remoteCurrency !== payment.currency.toUpperCase()) {
    return { accepted: false, reason: "remote_payment_not_confirmed" };
  }

  await deps.markPaid(payment.id, transactionId, new Date());
  return { accepted: true, reason: "paid" };
}
