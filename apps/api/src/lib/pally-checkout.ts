import { isValidCatalogProduct } from "./catalog";
import type { PallyPaymentMethod } from "../services/pally";
import { calculateRetailPrice, getRetailPriceConfig } from "./retail-pricing";

export type CheckoutProduct = {
  id: string;
  name: string;
  price: string | number;
  currency: string;
  deliveryType?: string;
  attributes: Record<string, unknown>;
};

export type CheckoutDependencies = {
  isEnabled(): boolean;
  isPallyConfigured(): boolean;
  getProduct(productId: string): Promise<unknown>;
  createPendingOrder(input: {
    userId: string;
    requestKey: string;
    productId: string;
    productName: string;
    amount: string;
    supplierCost: string;
    markupPercent: string;
  }): Promise<{ orderId: string; paymentId: string; amount: string; existing: boolean; paymentUrl: string | null; paymentStatus: string }>;
  createBill(input: {
    orderId: string;
    amount: string;
    currencyIn: "RUB";
    paymentMethod: PallyPaymentMethod;
    successUrl: string;
    failUrl: string;
    resultUrl: string;
  }): Promise<unknown>;
  saveBill(paymentId: string, billId: string, paymentUrl: string): Promise<void>;
  markBillCreationFailed(paymentId: string): Promise<void>;
};

function money(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const raw = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  const normalized = `${whole}.${fraction.padEnd(2, "0")}`;
  if (!Number.isFinite(Number(normalized)) || Number(normalized) <= 0) return null;
  return normalized;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function createCheckout(
  input: { userId: string; productId: string; paymentMethod: PallyPaymentMethod; requestKey: string },
  deps: CheckoutDependencies,
): Promise<{ orderId: string; paymentUrl: string; amount: string; currency: "RUB"; reused: boolean }> {
  if (!deps.isEnabled()) throw Object.assign(new Error("Checkout is disabled"), { statusCode: 404 });
  if (!deps.isPallyConfigured()) throw Object.assign(new Error("Pally is not configured"), { statusCode: 503 });
  if (!input.userId || !input.productId || !input.requestKey || input.requestKey.length > 128) {
    throw Object.assign(new Error("Invalid checkout input"), { statusCode: 400 });
  }
  if (input.paymentMethod !== "BANK_CARD" && input.paymentMethod !== "SBP") {
    throw Object.assign(new Error("Unsupported payment method"), { statusCode: 400 });
  }

  const rawProduct = await deps.getProduct(input.productId);
  if (!isValidCatalogProduct(rawProduct) || rawProduct.id !== input.productId ||
      (rawProduct as CheckoutProduct).deliveryType !== "esim") {
    throw Object.assign(new Error("Product is unavailable"), { statusCode: 404 });
  }
  const product = rawProduct as CheckoutProduct;
  const pricingConfig = getRetailPriceConfig();
  const supplierCost = money(product.price);
  let amount: string | null = null;
  try { amount = money(calculateRetailPrice(product.price)); }
  catch { amount = null; }
  if (!amount || product.currency.toUpperCase() !== "RUB") {
    throw Object.assign(new Error("Product price is invalid"), { statusCode: 409 });
  }

  const local = await deps.createPendingOrder({
    userId: input.userId,
    requestKey: input.requestKey,
    productId: product.id,
    productName: product.name,
    amount,
    supplierCost: supplierCost || "",
    markupPercent: pricingConfig.markupPercent.toFixed(2),
  });
  if (local.paymentUrl) {
    const storedAmount = money(local.amount);
    if (!storedAmount) throw Object.assign(new Error("Stored payment amount is invalid"), { statusCode: 409 });
    return { orderId: local.orderId, paymentUrl: local.paymentUrl, amount: storedAmount, currency: "RUB", reused: true };
  }
  if (local.existing) {
    // A prior bill request may have timed out after Pally created the bill.
    // Never create a second bill automatically for the same idempotency key.
    throw Object.assign(new Error("Payment bill is being reconciled; retry later"), { statusCode: 409 });
  }

  try {
    const response = await deps.createBill({
      orderId: local.orderId,
      amount,
      currencyIn: "RUB",
      paymentMethod: input.paymentMethod,
      successUrl: "https://esimmobile.ru/payment/success",
      failUrl: "https://esimmobile.ru/payment/fail",
      resultUrl: "https://esimmobile.ru/api/webhooks/pally",
    });
    if (!isRecord(response) || typeof response.bill_id !== "string" || !response.bill_id ||
        typeof (response.link_page_url ?? response.link_url) !== "string" ||
        !String(response.link_page_url ?? response.link_url).startsWith("https://")) {
      throw new Error("Pally returned an invalid bill response");
    }
    const paymentUrl = String(response.link_page_url ?? response.link_url);
    await deps.saveBill(local.paymentId, response.bill_id, paymentUrl);
    return { orderId: local.orderId, paymentUrl, amount, currency: "RUB", reused: false };
  } catch (error) {
    // Keep the order/payment record. It is an audit trail and must not be
    // retried blindly because Pally may have created a bill before a timeout.
    await deps.markBillCreationFailed(local.paymentId).catch(() => undefined);
    throw error;
  }
}
