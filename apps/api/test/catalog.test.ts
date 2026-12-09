import assert from "node:assert/strict";
import test from "node:test";
import { extractCatalogItems, filterCatalogProducts } from "../src/lib/catalog";

const validProduct = {
  id: "product-1",
  deliveryType: "esim",
  name: "Travel eSIM",
  price: 250,
  currency: "RUB",
  quantity: 10,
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

test("requires a daily amount for daily_limit_reduced, even when internet_unlimited is true", () => {
  const dailyLimit = {
    ...validProduct,
    attributes: {
      internet_gb: 2,
      package_period_days: 7,
      internet_unlimited: true,
      data_usage_type: "daily_limit_reduced",
    },
  };
  const missingDailyAmount = {
    ...validProduct,
    attributes: {
      package_period_days: 7,
      internet_unlimited: true,
      data_usage_type: "daily_limit_reduced",
    },
  };

  assert.deepEqual(filterCatalogProducts([dailyLimit]).products, [dailyLimit]);
  assert.deepEqual(filterCatalogProducts([missingDailyAmount]), {
    products: [],
    excluded: 1,
    duplicatesRemoved: 0,
  });
});


test("excludes products without positive stock or a valid price", () => {
  const result = filterCatalogProducts([
    validProduct,
    { ...validProduct, id: "out-of-stock", quantity: 0 },
    { ...validProduct, id: "missing-stock", quantity: null },
    { ...validProduct, id: "no-price", price: null },
  ]);
  assert.deepEqual(result.products, [validProduct]);
  assert.equal(result.excluded, 3);
  assert.equal(result.duplicatesRemoved, 0);
});
