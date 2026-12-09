import { isValidCatalogProduct } from "./catalog";
import { calculateRetailPrice, getRetailPriceConfig } from "./retail-pricing";

type RecordValue = Record<string, unknown>;
export type EnotCheckoutProduct = {
  id: string;
  name: string;
  price: string | number;
  currency: string;
  deliveryType?: string;
  attributes: Record<string, unknown>;
};

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function money(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const raw = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  const normalized = whole + "." + fraction.padEnd(2, "0");
  return Number(normalized) > 0 && Number.isFinite(Number(normalized)) ? normalized : null;
}

export type EnotCheckoutDependencies = {
  isEnabled(): boolean;
  isConfigured(): boolean;
  getProduct(productId: string): Promise<unknown>;
  getEnabledServices(): Promise<string[]>;
  getPaymentTariffs(): Promise<RecordValue[]>;
  createInvoice(input: {
    amount: string;
    orderId: string;
    currency: "RUB";
    hookUrl: string;
    successUrl: string;
    failUrl: string;
    service: string;
  }): Promise<{ invoiceId: string; paymentUrl: string; amount?: string; currency?: string }>;
  createPendingOrder(input: {
    userId: string;
    requestKey: string;
    productId: string;
    productName: string;
    amount: string;
    supplierCost: string;
    markupPercent: string;
  }): Promise<{
    orderId: string;
    paymentId: string;
    amount: string;
    existing: boolean;
    paymentUrl: string | null;
    paymentStatus: string;
  }>;
  saveInvoice(paymentId: string, invoiceId: string, paymentUrl: string, service: string): Promise<void>;
  markInvoiceCreationUnknown(paymentId: string): Promise<void>;
};

export async function createEnotCheckout(
  input: { userId: string; productId: string; service: string; requestKey: string },
  deps: EnotCheckoutDependencies,
): Promise<{ orderId: string; paymentUrl: string; amount: string; currency: "RUB"; service: string; reused: boolean }> {
  if (!deps.isEnabled()) throw Object.assign(new Error("ENOT checkout is disabled"), { statusCode: 404 });
  if (!deps.isConfigured()) throw Object.assign(new Error("ENOT is not configured"), { statusCode: 503 });
  if (!input.userId || !input.productId || !input.service || !input.requestKey || input.requestKey.length > 128) {
    throw Object.assign(new Error("Invalid ENOT checkout input"), { statusCode: 400 });
  }

  const [enabledServices, tariffs] = await Promise.all([deps.getEnabledServices(), deps.getPaymentTariffs()]);
  if (!enabledServices.includes(input.service)) throw Object.assign(new Error("Payment method is not enabled by the administrator"), { statusCode: 400 });
  const tariff = tariffs.find(item => item.service === input.service && item.currency === "RUB" && item.status === "enabled");
  if (!tariff) throw Object.assign(new Error("Payment method is not currently available at ENOT"), { statusCode: 409 });

  const rawProduct = await deps.getProduct(input.productId);
  if (!isValidCatalogProduct(rawProduct) || rawProduct.id !== input.productId ||
      (rawProduct as EnotCheckoutProduct).deliveryType !== "esim") {
    throw Object.assign(new Error("Product is unavailable"), { statusCode: 404 });
  }
  const product = rawProduct as EnotCheckoutProduct;
  const pricing = getRetailPriceConfig();
  const supplierCost = money(product.price);
  let amount: string | null = null;
  try { amount = money(calculateRetailPrice(product.price)); } catch { amount = null; }
  if (!amount || !supplierCost || product.currency.toUpperCase() !== "RUB") {
    throw Object.assign(new Error("Product price is invalid"), { statusCode: 409 });
  }
  const amountNumber = Number(amount);
  const min = Number(tariff.min_sum);
  const max = Number(tariff.max_sum);
  if ((Number.isFinite(min) && min > 0 && amountNumber < min) || (Number.isFinite(max) && max > 0 && amountNumber > max)) {
    throw Object.assign(new Error("Order amount is outside ENOT payment method limits"), { statusCode: 409 });
  }

  const local = await deps.createPendingOrder({
    userId: input.userId,
    requestKey: input.requestKey,
    productId: product.id,
    productName: product.name,
    amount,
    supplierCost,
    markupPercent: pricing.markupPercent.toFixed(2),
  });
  if (local.paymentUrl) {
    const storedAmount = money(local.amount);
    if (!storedAmount) throw Object.assign(new Error("Stored payment amount is invalid"), { statusCode: 409 });
    return { orderId: local.orderId, paymentUrl: local.paymentUrl, amount: storedAmount, currency: "RUB", service: input.service, reused: true };
  }
  if (local.existing) throw Object.assign(new Error("Payment invoice is being reconciled; retry later"), { statusCode: 409 });

  try {
    const invoice = await deps.createInvoice({
      amount,
      orderId: local.orderId,
      currency: "RUB",
      hookUrl: "https://esimmobile.ru/api/webhooks/enot",
      successUrl: "https://esimmobile.ru/payment/success",
      failUrl: "https://esimmobile.ru/payment/fail",
      service: input.service,
    });
    if (!isRecord(invoice) || typeof invoice.invoiceId !== "string" || !invoice.invoiceId ||
        typeof invoice.paymentUrl !== "string" || !invoice.paymentUrl.startsWith("https://")) {
      throw new Error("ENOT returned an invalid invoice response");
    }
    if (invoice.amount !== undefined && money(invoice.amount) !== amount) throw new Error("ENOT invoice amount does not match the local order");
    if (invoice.currency !== undefined && (typeof invoice.currency !== "string" || invoice.currency.toUpperCase() !== "RUB")) throw new Error("ENOT invoice currency does not match the local order");
    await deps.saveInvoice(local.paymentId, invoice.invoiceId, invoice.paymentUrl, input.service);
    return { orderId: local.orderId, paymentUrl: invoice.paymentUrl, amount, currency: "RUB", service: input.service, reused: false };
  } catch (error) {
    await deps.markInvoiceCreationUnknown(local.paymentId).catch(() => undefined);
    throw error;
  }
}
