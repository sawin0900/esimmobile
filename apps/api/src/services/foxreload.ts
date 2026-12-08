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
) {
  const allEsimItems: unknown[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | null = null;
  let pages = 0;

  do {
    const params: Record<string, string> = {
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

export async function getAllEsimProducts() {
  return loadAllEsimProducts((params) => request("/api/products/", params));
}
