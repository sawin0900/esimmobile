import crypto from "node:crypto";

type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;
type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Matches the compact JSON form used by ENOT's published HMAC example (sorted keys, no escaped Unicode or slashes). */
export function serializeEnotSignaturePayload(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return "[" + value.map(serializeEnotSignaturePayload).join(",") + "]";
  const record = value as JsonRecord;
  return "{" + Object.keys(record).sort().map(key =>
    JSON.stringify(key) + ":" + serializeEnotSignaturePayload(record[key])
  ).join(",") + "}";
}

export function verifyEnotWebhookSignature(payload: unknown, signature: unknown, secret: string): boolean {
  if (!secret || typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature) || !isRecord(payload)) return false;
  const expected = crypto.createHmac("sha256", Buffer.from(secret, "utf8"))
    .update(serializeEnotSignaturePayload(payload), "utf8").digest();
  const supplied = Buffer.from(signature, "hex");
  return supplied.length === expected.length && crypto.timingSafeEqual(expected, supplied);
}

export function createEnotClient(options: {
  baseUrl?: string;
  shopId?: string;
  apiKey?: string;
  webhookSecret?: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
} = {}) {
  const baseUrl = options.baseUrl || process.env.ENOT_API_BASE_URL || "https://api.enot.io";
  const shopId = options.shopId ?? process.env.ENOT_SHOP_ID ?? "";
  const apiKey = options.apiKey ?? process.env.ENOT_API_KEY ?? "";
  const webhookSecret = options.webhookSecret ?? process.env.ENOT_WEBHOOK_SECRET ?? "";
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = options.timeoutMs ?? 20000;

  const isConfigured = () => Boolean(shopId && apiKey);
  const isWebhookConfigured = () => Boolean(webhookSecret);

  async function request(path: string, init: RequestInit = {}) {
    if (!isConfigured()) throw Object.assign(new Error("ENOT is not configured"), { statusCode: 503 });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(new URL(path, baseUrl), {
        ...init,
        headers: {
          Accept: "application/json",
          "x-api-key": apiKey,
          ...(init.body ? { "Content-Type": "application/json" } : {}),
          ...(init.headers || {}),
        },
        signal: controller.signal,
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw Object.assign(new Error(`ENOT API returned HTTP ${response.status}`), { statusCode: response.status >= 500 ? 502 : response.status, response: body });
      if (!isRecord(body) || body.status_check === false) throw Object.assign(new Error("ENOT returned an invalid response"), { statusCode: 502 });
      return body;
    } catch (error: any) {
      if (error?.name === "AbortError") throw Object.assign(new Error("ENOT API request timed out"), { statusCode: 504 });
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    isConfigured,
    isWebhookConfigured,
    verifyWebhook(payload: unknown, signature: unknown) {
      return verifyEnotWebhookSignature(payload, signature, webhookSecret);
    },
    async getPaymentTariffs() {
      const body = await request(`/shops/${encodeURIComponent(shopId)}/payment-tariffs`);
      const data = isRecord(body.data) ? body.data : {};
      return Array.isArray(data.tariffs) ? data.tariffs.filter(isRecord) : [];
    },
    async createInvoice(input: {
      amount: string;
      orderId: string;
      currency: "RUB";
      hookUrl: string;
      successUrl: string;
      failUrl: string;
      service: string;
    }) {
      if (!/^\d+(?:\.\d{1,2})?$/.test(input.amount) || Number(input.amount) <= 0) throw new Error("ENOT invoice amount is invalid");
      if (!input.orderId || input.orderId.length > 255) throw new Error("ENOT order ID is invalid");
      for (const url of [input.hookUrl, input.successUrl, input.failUrl]) {
        if (!url.startsWith("https://")) throw new Error("ENOT callback and return URLs must use HTTPS");
      }
      const body = await request("/invoice/create", {
        method: "POST",
        body: JSON.stringify({
          amount: Number(input.amount),
          order_id: input.orderId,
          currency: input.currency,
          shop_id: shopId,
          hook_url: input.hookUrl,
          success_url: input.successUrl,
          fail_url: input.failUrl,
          include_service: [input.service],
        }),
      });
      const data = isRecord(body.data) ? body.data : {};
      if (typeof data.id !== "string" || typeof data.url !== "string" || !data.url.startsWith("https://")) {
        throw Object.assign(new Error("ENOT returned an invalid invoice"), { statusCode: 502 });
      }
      return { invoiceId: data.id, paymentUrl: data.url, amount: String(data.amount ?? input.amount), currency: String(data.currency ?? input.currency), expired: data.expired ?? null };
    },
    async getInvoiceInfo(input: { invoiceId?: string; orderId?: string }) {
      if (!input.invoiceId && !input.orderId) throw new Error("ENOT invoice ID or order ID is required");
      const query = new URLSearchParams({ shop_id: shopId });
      if (input.invoiceId) query.set("invoice_id", input.invoiceId);
      else if (input.orderId) query.set("order_id", input.orderId);
      return request(`/invoice/info?${query.toString()}`);
    },
  };
}

const defaultClient = createEnotClient();
export const isEnotConfigured = defaultClient.isConfigured;
export const isEnotWebhookConfigured = defaultClient.isWebhookConfigured;
export const getEnotPaymentTariffs = defaultClient.getPaymentTariffs;
export const createEnotInvoice = defaultClient.createInvoice;
export const getEnotInvoiceInfo = defaultClient.getInvoiceInfo;
export const verifyEnotWebhook = defaultClient.verifyWebhook;
