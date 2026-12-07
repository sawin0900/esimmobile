import assert from "node:assert/strict";
import test from "node:test";
import { isDisplayableCatalogProduct } from "./catalog-product.mjs";
import { isDailyLimitReduced, isUnlimited, trafficLabel } from "./product-usage.mjs";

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

test("rejects absent and non-string currency values without throwing", () => {
  for (const currency of [undefined, null, 0, 42, {}, [], true]) {
    const product = { ...validProduct, currency };
    assert.doesNotThrow(() => isDisplayableCatalogProduct(product));
    assert.equal(isDisplayableCatalogProduct(product), false);
  }
});

test("accepts RUB and rejects unsupported currency strings", () => {
  assert.equal(isDisplayableCatalogProduct(validProduct), true);
  assert.equal(isDisplayableCatalogProduct({ ...validProduct, currency: "rub" }), true);
  assert.equal(isDisplayableCatalogProduct({ ...validProduct, currency: "USD" }), false);
});

test("treats daily_limit_reduced as a daily quota, not ordinary unlimited", () => {
  const dailyLimit = {
    ...validProduct,
    attributes: {
      internet_gb: 2,
      package_period_days: 7,
      internet_unlimited: true,
      data_usage_type: "daily_limit_reduced",
    },
  };

  assert.equal(isDisplayableCatalogProduct(dailyLimit), true);
  assert.equal(isDailyLimitReduced(dailyLimit.attributes), true);
  assert.equal(isUnlimited(dailyLimit.attributes), false);
  assert.equal(
    trafficLabel(dailyLimit.attributes),
    "2 ГБ/день; после достижения дневного лимита скорость снижается",
  );
});

test("requires the daily amount and never renders daily_limit_reduced as unlimited", () => {
  const missingDailyAmount = {
    ...validProduct,
    attributes: {
      package_period_days: 7,
      internet_unlimited: true,
      data_usage_type: "daily_limit_reduced",
    },
  };

  assert.equal(isDisplayableCatalogProduct(missingDailyAmount), false);
  assert.equal(trafficLabel(missingDailyAmount.attributes), "");
});

test("keeps explicit unlimited and metered product semantics distinct", () => {
  const unlimited = { ...validProduct, attributes: { package_period_days: 7, internet_unlimited: true } };
  const metered = { ...validProduct, attributes: { package_period_days: 7, internet_gb: 5 } };

  assert.equal(isUnlimited(unlimited.attributes), true);
  assert.equal(trafficLabel(unlimited.attributes), "Безлимитный интернет");
  assert.equal(isUnlimited(metered.attributes), false);
  assert.equal(trafficLabel(metered.attributes), "5 ГБ");
});

test("rejects malformed optional product fields instead of crashing the catalog", () => {
  for (const product of [
    { ...validProduct, id: null },
    { ...validProduct, price: {} },
    { ...validProduct, attributes: null },
    { ...validProduct, attributes: { ...validProduct.attributes, country_code: {} } },
    { ...validProduct, attributes: { ...validProduct.attributes, internet_description: {} } },
  ]) {
    assert.doesNotThrow(() => isDisplayableCatalogProduct(product));
    assert.equal(isDisplayableCatalogProduct(product), false);
  }
});
