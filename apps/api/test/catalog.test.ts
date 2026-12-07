import assert from "node:assert/strict";
import test from "node:test";
import { extractCatalogItems, filterCatalogProducts } from "../src/lib/catalog";

const validProduct = {
  id: "product-1",
  name: "Travel eSIM",
  price: 250,
  currency: "RUB",
  attributes: {
    internet_gb: 5,
    package_period_days: 7,
  },
};

test("accepts catalog arrays and an empty items array", () => {
  assert.deepEqual(extractCatalogItems([validProduct]), [validProduct]);
  assert.deepEqual(extractCatalogItems({ items: [] }), []);
});

test("rejects missing or incorrectly typed catalog items", () => {
  assert.throws(() => extractCatalogItems({}), /Invalid catalog response/);
  assert.throws(() => extractCatalogItems({ items: "not-an-array" }), /Invalid catalog response/);
  assert.throws(() => extractCatalogItems(null), /Invalid catalog response/);
});

test("keeps valid products and drops duplicate or invalid product records", () => {
  const result = filterCatalogProducts([
    validProduct,
    { ...validProduct },
    { ...validProduct, id: undefined },
    { ...validProduct, id: "" },
    { ...validProduct, id: " " },
    { ...validProduct, id: "bad/id" },
    { ...validProduct, price: undefined },
    { ...validProduct, price: 0 },
    { ...validProduct, price: -1 },
    { ...validProduct, currency: undefined },
    { ...validProduct, currency: "US" },
    { ...validProduct, attributes: { package_period_days: 7 } },
    { ...validProduct, attributes: { internet_gb: 5, package_period_days: 1.5 } },
    { ...validProduct, attributes: { internet_gb: 5 } },
  ]);

  assert.deepEqual(result.products, [validProduct]);
  assert.equal(result.duplicatesRemoved, 1);
  assert.equal(result.excluded, 12);
});

test("accepts explicitly unlimited plans without inventing a GB amount", () => {
  const unlimited = {
    ...validProduct,
    attributes: { package_period_days: 7, internet_unlimited: true },
  };
  assert.deepEqual(filterCatalogProducts([unlimited]).products, [unlimited]);
});
