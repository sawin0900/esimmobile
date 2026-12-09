import assert from "node:assert/strict";
import test from "node:test";
import { loadAllEsimProducts } from "../src/services/foxreload";

// Test the supplier cursor contract without making live API requests.
const esim = (id: string) => ({
  id,
  deliveryType: "esim",
  name: `eSIM ${id}`,
  price: 100,
  currency: "RUB",
  quantity: 10,
  attributes: { internet_gb: 1, package_period_days: 7 },
});
const code = { id: "code-1", deliveryType: "code", name: "Gift card" };

test("loads every cursor page and keeps only eSIM products", async () => {
  const calls: Record<string, string>[] = [];
  const result = await loadAllEsimProducts(async (params) => {
    calls.push(params);
    if (!params.cursor) {
      return { items: [esim("a"), code], nextCursor: "cursor-2" };
    }
    assert.equal(params.cursor, "cursor-2");
    return { items: [esim("b")], nextCursor: null };
  }, 0);

  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], { category_id_or_slug: "esim", includeDescendants: "true", limit: "200" });
  assert.deepEqual(calls[1], { category_id_or_slug: "esim", includeDescendants: "true", limit: "200", cursor: "cursor-2" });
  assert.deepEqual(result.items, [esim("a"), esim("b")]);
  assert.equal(result.fetched, 2);
  assert.equal(result.pages, 2);
});

test("supports a nested pagination nextCursor field", async () => {
  const result = await loadAllEsimProducts(async (params) => {
    if (!params.cursor) return { items: [esim("a")], pagination: { nextCursor: "next" } };
    return { items: [esim("b")], pagination: { nextCursor: null } };
  }, 0);
  assert.deepEqual(result.items, [esim("a"), esim("b")]);
  assert.equal(result.pages, 2);
});

test("stops when the supplier returns an empty final page", async () => {
  let calls = 0;
  const result = await loadAllEsimProducts(async () => {
    calls += 1;
    return { items: [], nextCursor: null };
  }, 0);
  assert.equal(calls, 1);
  assert.deepEqual(result, { items: [], fetched: 0, pages: 1 });
});

test("rejects a repeated cursor instead of looping forever", async () => {
  let calls = 0;
  await assert.rejects(
    () => loadAllEsimProducts(async () => {
      calls += 1;
      return { items: [esim(String(calls))], nextCursor: "same-cursor" };
    }, 0),
    /repeated cursor/,
  );
  assert.equal(calls, 2);
});
