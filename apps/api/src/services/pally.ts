import crypto from "node:crypto";

const DEFAULT_BASE = process.env.PALLY_API_BASE_URL || "https://pal24.pro/api/v1";

type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export type PallyPaymentMethod = "BANK_CARD" | "SBP";

export type PallyCreateBillInput = {
  orderId: string;
  amount: string;
  currencyIn: string;
  paymentMethod: PallyPaymentMethod;
  successUrl: string;
  failUrl: string;
  resultUrl: string;
};

export function verifyPallyRefundPostbackSignature(
  fields: { Amount?: unknown; Currency?: unknown; BillId?: unknown; PaymentId?: unknown; Id?: unknown; SignatureValue?: unknown },
  apiToken: string,
): boolean {
  const values = [fields.Amount, fields.Currency, fields.BillId, fields.PaymentId, fields.Id, fields.SignatureValue];
  if (!apiToken || values.some(value => typeof value !== "string" || !value)) return false;
  const expected = crypto.createHash("md5")
    .update([fields.Amount, fields.Currency, fields.BillId, fields.PaymentId, fields.Id, apiToken].join(":"))
    .digest("hex").toUpperCase();
  const supplied = (fields.SignatureValue as string).toUpperCase();
  if (!/^[A-F0-9]{32}$/.test(supplied)) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, "ascii"), Buffer.from(supplied, "ascii"));
}

export function verifyPallyPostbackSignature(
  fields: { OutSum?: unknown; InvId?: unknown; SignatureValue?: unknown },
  apiToken: string,
): boolean {
  if (!apiToken || typeof fields.OutSum !== "string" || typeof fields.InvId !== "string" ||
      typeof fields.SignatureValue !== "string" || !fields.SignatureValue) return false;

  const expected = crypto
    .createHash("md5")
    .update(fields.OutSum)
    .update(":")
    .update(fields.InvId)
    .update(":")
    .update(apiToken)
    .digest("hex")
    .toUpperCase();
  const supplied = fields.SignatureValue.toUpperCase();
  if (!/^[A-F0-9]{32}$/.test(supplied)) return false;
  const expectedBytes = Buffer.from(expected, "ascii");
  const suppliedBytes = Buffer.from(supplied, "ascii");
  return crypto.timingSafeEqual(expectedBytes, suppliedBytes);
}

export function createPallyClient(options: {
  baseUrl?: string;
  apiToken?: string;
  shopId?: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
} = {}) {
  const baseUrl = options.baseUrl || DEFAULT_BASE;
  const apiToken = options.apiToken ?? process.env.PALLY_API_TOKEN ?? "";
  const shopId = options.shopId ?? process.env.PALLY_SHOP_ID ?? "";
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = options.timeoutMs ?? 20000;

  function isConfigured() {
    return Boolean(apiToken && shopId);
  }

  async function request(path: string, init: RequestInit = {}) {
    if (!isConfigured()) {
      const error: any = new Error("Pally is not configured");
      error.statusCode = 503;
      throw error;
    }
    const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(new URL((path.startsWith("/") ? path.slice(1) : path), base), {
        ...init,
        headers: {
          Authorization: `Bearer ${apiToken}`,
          Accept: "application/json",
          ...(init.body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
          ...(init.headers || {}),
        },
        signal: controller.signal,
      });
      if (!response.ok) {
        const error: any = new Error(`Pally API returned HTTP ${response.status}`);
        error.statusCode = response.status >= 500 ? 502 : response.status;
        throw error;
      }
      return await response.json();
    } catch (cause: any) {
      if (cause?.name === "AbortError") {
        const error: any = new Error("Pally API request timed out");
        error.statusCode = 504;
        throw error;
      }
      throw cause;
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    isConfigured,
    createBill(input: PallyCreateBillInput) {
      if (!input.orderId || input.orderId.length > 128) throw new Error("Pally orderId must contain 1–128 characters");
      if (!/^\d+(?:\.\d{1,2})?$/.test(input.amount) || Number(input.amount) <= 0) {
        throw new Error("Pally amount must be a positive decimal with up to two fractional digits");
      }
      for (const url of [input.successUrl, input.failUrl, input.resultUrl]) {
        if (!url.startsWith("https://")) throw new Error("Pally return and result URLs must use HTTPS");
      }
      return request("/bill/create", {
        method: "POST",
        body: new URLSearchParams({
          amount: input.amount,
          shop_id: shopId,
          order_id: input.orderId,
          currency_in: input.currencyIn,
          type: "normal",
          payment_method: input.paymentMethod,
          success_url: input.successUrl,
          fail_url: input.failUrl,
          result_url: input.resultUrl,
        }).toString(),
      });
    },
    getPaymentStatus(billId: string) {
      if (!billId) throw new Error("Pally bill ID is required");
      return request(`/bill/status?id=${encodeURIComponent(billId)}`);
    },
    getRefundStatus(refundId: string) {
      if (!refundId) throw new Error("Pally refund ID is required");
      return request(`/refund/status?id=${encodeURIComponent(refundId)}`);
    },
  };
}

const defaultPallyClient = createPallyClient();

export const isPallyConfigured = defaultPallyClient.isConfigured;
export const createPallyBill = defaultPallyClient.createBill;
export const getPallyPaymentStatus = defaultPallyClient.getPaymentStatus;
export const getPallyRefundStatus = defaultPallyClient.getRefundStatus;
