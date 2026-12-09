import { extractCatalogItems } from "../lib/catalog";
import { createAsyncStaleTtlCache } from "../lib/async-cache";

const BASE = process.env.FOXRELOAD_BASE_URL || "https://public-api.foxreload.com";
const KEY = process.env.FOXRELOAD_API_KEY || "";

export function isConfigured(): boolean {
  return Boolean(KEY && KEY.length > 10);
}

async function request(path: string, params?: Record<string, string>) {
  if (!isConfigured()) {
    const err: any = new Error("FoxReload API key not configured");
    err.statusCode = 503;
    throw err;
  }
  const url = new URL(path, BASE);
  if (params) Object.entries(params).forEach(([k, v]) => { if (v != null && v !== "") url.searchParams.set(k, v); });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url.toString(), {
      headers: { "X-API-Key": KEY, "X-Language": "ru", "X-Currency": "rub", Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) {
      const err: any = new Error(`FoxReload ${res.status}`);
      err.statusCode = res.status === 429 ? 503 : res.status >= 500 ? 502 : res.status;
      const retryAfter = res.headers.get("retry-after");
      if (retryAfter) err.retryAfter = retryAfter;
      throw err;
    }
    return await res.json();
  } catch (e: any) {
    clearTimeout(timeout);
    if (e.name === "AbortError") { const err: any = new Error("FoxReload timeout"); err.statusCode = 504; throw err; }
    throw e;
  }
}

function getNextCursor(data: unknown): string | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  const pagination = record.pagination && typeof record.pagination === "object"
    ? record.pagination as Record<string, unknown>
    : undefined;
  const value = record.nextCursor ?? pagination?.nextCursor;
  return typeof value === "string" && value.length > 0 ? value : null;
}

export async function getCategories() {
  return request("/api/categories/tree");
}

export async function searchProducts(query: string, limit = "50", offset = "0") {
  return request("/api/products/search", { query, limit, offset });
}

export async function getProduct(id: string) {
  return request(`/api/products/${encodeURIComponent(id)}`);
}

/**
 * Imports the complete FoxReload catalogue using cursor pagination, then
 * keeps only eSIM-delivered products. FoxReload prices are requested in RUB.
 */
export async function loadAllEsimProducts(
  fetchPage: (params: Record<string, string>) => Promise<unknown>,
  pageDelayMs = 500,
) {
  const allEsimItems: unknown[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | null = null;
  let pages = 0;

  do {
    // FoxReload's documented catalogue contract requires the eSIM root
    // category and returns an opaque nextCursor. Keep requests sequential
    // and paced to avoid triggering supplier rate limits.
    if (pages > 0 && pageDelayMs > 0) {
      await new Promise(resolve => setTimeout(resolve, pageDelayMs));
    }
    const params: Record<string, string> = {
      category_id_or_slug: "esim",
      includeDescendants: "true",
      limit: "200",
    };
    if (cursor) params.cursor = cursor;

    const batch = await fetchPage(params);
    const pageItems = extractCatalogItems(batch);
    allEsimItems.push(...pageItems.filter((item) =>
      Boolean(item) &&
      typeof item === "object" &&
      !Array.isArray(item) &&
      (item as Record<string, unknown>).deliveryType === "esim"
    ));

    const nextCursor = getNextCursor(batch);
    pages += 1;
    if (!nextCursor) break;
    if (seenCursors.has(nextCursor)) {
      throw new Error("FoxReload catalogue pagination returned a repeated cursor");
    }
    seenCursors.add(nextCursor);
    cursor = nextCursor;

    // Guard against a malformed upstream cursor that never terminates.
    if (pages >= 1000) throw new Error("FoxReload catalogue exceeded the pagination safety limit");
  } while (cursor);

  return { items: allEsimItems, fetched: allEsimItems.length, pages };
}

// Share the last successful supplier snapshot across public and admin routes.
// Serve it for up to 24 hours during upstream failures and suppress retries
// during cooldown, respecting FoxReload Retry-After when supplied.
const getCachedAllEsimProducts = createAsyncStaleTtlCache(
  () => loadAllEsimProducts((params) => request("/api/products/", params), 500),
  5 * 60_000,
  { errorTtlMs: 60_000, maxStaleMs: 24 * 60 * 60_000 },
);

export async function getAllEsimProducts() {
  return getCachedAllEsimProducts();
}


export type FoxReloadOrderItemInput = {
  itemId: string;
  quantity: number;
  note?: Record<string, unknown>;
};

export type FoxReloadCreateOrderInput = {
  /** Stable local order ID; FoxReload uses this to make retries idempotent. */
  idempotencyKey: string;
  items: FoxReloadOrderItemInput[];
};

type FoxReloadFetch = (input: string | URL, init?: RequestInit) => Promise<Response>;

export function createFoxReloadOrdersClient(options: {
  baseUrl?: string;
  apiKey?: string;
  fetchImpl?: FoxReloadFetch;
} = {}) {
  const baseUrl = options.baseUrl || BASE;
  const apiKey = options.apiKey ?? KEY;
  const fetchImpl = options.fetchImpl || fetch;

  async function orderRequest(path: string, init: RequestInit = {}) {
    if (!apiKey || apiKey.length <= 10) {
      const err: any = new Error("FoxReload API key not configured");
      err.statusCode = 503;
      throw err;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetchImpl(new URL(path, baseUrl), {
        ...init,
        headers: {
          "X-API-Key": apiKey,
          "X-Language": "ru",
          "X-Currency": "rub",
          Accept: "application/json",
          ...(init.body ? { "Content-Type": "application/json" } : {}),
          ...(init.headers || {}),
        },
        signal: controller.signal,
      });
      if (!response.ok) {
        const err: any = new Error(`FoxReload order API returned HTTP ${response.status}`);
        err.statusCode = response.status === 429 ? 503 : response.status >= 500 ? 502 : response.status;
        const retryAfter = response.headers.get("retry-after");
        if (retryAfter) err.retryAfter = retryAfter;
        throw err;
      }
      return await response.json();
    } catch (error: any) {
      if (error?.name === "AbortError") {
        const err: any = new Error("FoxReload order API timeout; check the order by idempotencyKey before retrying");
        err.statusCode = 504;
        throw err;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    createOrder(input: FoxReloadCreateOrderInput) {
      if (!input.idempotencyKey || input.idempotencyKey.length > 128) {
        throw new Error("FoxReload idempotencyKey must contain 1–128 characters");
      }
      if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 10) {
        throw new Error("FoxReload orders require 1–10 items");
      }
      for (const item of input.items) {
        if (!item.itemId || !Number.isInteger(item.quantity) || item.quantity < 1) {
          throw new Error("Each FoxReload order item needs an itemId and positive integer quantity");
        }
      }
      // No totalPrice or paymentProvider is sent: the supplier resolves the
      // current RUB price, and the later /pay call deducts the supplier balance.
      return orderRequest("/api/orders/", {
        method: "POST",
        body: JSON.stringify({ idempotencyKey: input.idempotencyKey, items: input.items }),
      });
    },
    findOrderByIdempotencyKey(idempotencyKey: string) {
      if (!idempotencyKey || idempotencyKey.length > 128) {
        throw new Error("FoxReload idempotencyKey must contain 1–128 characters");
      }
      return orderRequest(`/api/orders/?idempotencyKey=${encodeURIComponent(idempotencyKey)}&limit=1`);
    },
    payOrder(orderId: string) {
      if (!orderId) throw new Error("FoxReload order ID is required");
      // The order was created without an external payment provider. An empty
      // POST /pay therefore charges the FoxReload account balance.
      return orderRequest(`/api/orders/${encodeURIComponent(orderId)}/pay`, { method: "POST" });
    },
    getOrder(orderId: string) {
      if (!orderId) throw new Error("FoxReload order ID is required");
      return orderRequest(`/api/orders/${encodeURIComponent(orderId)}`);
    },
  };
}

const defaultOrdersClient = createFoxReloadOrdersClient();

export const createOrder = defaultOrdersClient.createOrder;
export const payOrder = defaultOrdersClient.payOrder;
export const getOrder = defaultOrdersClient.getOrder;
export const findOrderByIdempotencyKey = defaultOrdersClient.findOrderByIdempotencyKey;
