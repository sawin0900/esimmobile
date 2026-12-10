import assert from "node:assert/strict";
import test from "node:test";
import { loadCatalog } from "./catalog-loader.mjs";
import { buildCatalogUrl } from "./catalog-query.mjs";

function response({ ok = true, status = 200, json }) {
  return { ok, status, json };
}

test("accepts a valid items array", async () => {
  const items = [{ id: "product-1" }];
  const result = await loadCatalog(async () => response({ json: async () => ({ items, fetched: 1 }) }), "/catalog");
  assert.deepEqual(result.items, items);
  assert.deepEqual(result.meta, { fetched: 1 });
});

test("keeps pagination and catalog facets from the API response", async () => {
  const expectedMeta = {
    total: 26,
    catalogTotal: 53,
    page: 2,
    pageSize: 24,
    pageCount: 2,
    countryCodes: ["TR", "US"],
    popularDestinationCodes: ["TR"],
  };
  const result = await loadCatalog(async () => response({ json: async () => ({ items: [], ...expectedMeta }) }), "/catalog");
  assert.deepEqual(result.meta, expectedMeta);
});

test("builds a bounded catalog request with active filters", () => {
  const url = buildCatalogUrl("/api/catalog/products", {
    page: 3,
    limit: 24,
    q: "  Turkey ",
    country: "TR",
    scope: "region",
    type: "unlimited",
    minGb: "5",
    maxPrice: "2000",
    sort: "price-desc",
  });
  assert.equal(
    url,
    "/api/catalog/products?page=3&limit=24&q=Turkey&country=TR&scope=region&type=unlimited&minGb=5&maxPrice=2000&sort=price-desc",
  );
});

test("accepts a valid empty catalog", async () => {
  const result = await loadCatalog(async () => response({ json: async () => ({ items: [] }) }), "/catalog");
  assert.deepEqual(result.items, []);
});

test("rejects missing items and items with the wrong type", async () => {
  for (const body of [{}, { items: "not-an-array" }, null, []]) {
    await assert.rejects(
      loadCatalog(async () => response({ json: async () => body }), "/catalog"),
      /invalid-catalog-response/,
    );
  }
});

test("rejects malformed JSON", async () => {
  await assert.rejects(
    loadCatalog(async () => response({ json: async () => { throw new SyntaxError("bad json"); } }), "/catalog"),
    /invalid-catalog-response/,
  );
});

test("rejects HTTP errors without exposing response details", async () => {
  await assert.rejects(
    loadCatalog(async () => response({ ok: false, status: 500, json: async () => ({ detail: "private" }) }), "/catalog"),
    (error) => error.message === "catalog-unavailable",
  );
});

test("propagates unavailable network requests for the caller to handle generically", async () => {
  await assert.rejects(
    loadCatalog(async () => { throw new TypeError("network failure"); }, "/catalog"),
    /network failure/,
  );
});
