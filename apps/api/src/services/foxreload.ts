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
  return request("/api/categories/", { limit: "50" });
}

export async function searchProducts(query: string, limit = "50", offset = "0") {
  return request("/api/products/search", { query, limit, offset });
}

export async function getProduct(id: string) {
  return request(`/api/products/${encodeURIComponent(id)}`);
}

export async function getAllEsimProducts() {
  const batch = await searchProducts("esim", "50", "0");
  const list = Array.isArray(batch) ? batch : (batch.items || []);
  const seen = new Set<string>();
  const unique: any[] = [];
  for (const p of list) {
    if (p.id && !seen.has(p.id)) { seen.add(p.id); unique.push(p); }
  }
  return { items: unique, fetched: list.length, uniqueIds: unique.length, duplicatesRemoved: list.length - unique.length };
}
