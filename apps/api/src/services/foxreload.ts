import { extractCatalogItems } from "../lib/catalog";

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
      err.statusCode = res.status >= 500 ? 502 : res.status;
      throw err;
    }
    return await res.json();
  } catch (e: any) {
    clearTimeout(timeout);
    if (e.name === "AbortError") { const err: any = new Error("FoxReload timeout"); err.statusCode = 504; throw err; }
    throw e;
  }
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

export async function getAllEsimProducts() {
  const items: unknown[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;

  // FoxReload documents cursor pagination for a complete catalogue import.
  // Fetch pages sequentially to respect its per-IP rate limit.
  for (let page = 0; page < 1000; page++) {
    const params: Record<string, string> = {
      includeDescendants: "true",
      limit: "200",
    };
    if (cursor) params.cursor = cursor;

    const response = await request("/api/products/", params);
    const pageItems = extractCatalogItems(response);
    items.push(...pageItems.filter((item: any) => item?.deliveryType === "esim"));

    const nextCursor = response && typeof response === "object" && !Array.isArray(response)
      ? (response as Record<string, unknown>).nextCursor
      : null;

    if (nextCursor == null || nextCursor === "") break;
    if (typeof nextCursor !== "string" || seenCursors.has(nextCursor)) {
      throw new Error("Invalid FoxReload catalogue cursor");
    }
    seenCursors.add(nextCursor);
    cursor = nextCursor;

    if (page === 999) {
      throw new Error("FoxReload catalogue pagination limit exceeded");
    }
  }

  return { items, fetched: items.length };
}
