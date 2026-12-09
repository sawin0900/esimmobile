import assert from "node:assert/strict";
import test from "node:test";
import {
  applyRetailPricing,
  calculateRetailPrice,
  getRetailPriceConfig,
  getRecommendedMarkup,
  calculateRecommendedRetailPrice,
} from "../src/lib/retail-pricing";

test("applies the default 15 percent markup and rounds up to whole rubles", () => {
  const config = getRetailPriceConfig({});
  assert.equal(config.markupPercent, 15);
  assert.equal(calculateRetailPrice(250, config), 288);
  assert.equal(calculateRetailPrice("349.00", config), 402);
});

test("uses configurable markup while enforcing the 30 percent ceiling", () => {
  const config = getRetailPriceConfig({
    ESIM_DEFAULT_MARKUP_PERCENT: "20",
    ESIM_MAX_MARKUP_PERCENT: "30",
  } as NodeJS.ProcessEnv);
  assert.equal(calculateRetailPrice(100, config), 120);
  assert.throws(() => getRetailPriceConfig({
    ESIM_DEFAULT_MARKUP_PERCENT: "31",
    ESIM_MAX_MARKUP_PERCENT: "30",
  } as NodeJS.ProcessEnv), /between 0 and the configured maximum/);
});

test("rejects malformed or non-positive supplier prices", () => {
  for (const price of ["", "0", "-1", "12.345", "1,50", Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => calculateRetailPrice(price as string | number));
  }
});

test("replaces the supplier price with the retail price without mutating the source product", () => {
  const source = { id: "product-1", price: 250, currency: "RUB" };
  const priced = applyRetailPricing(source, { markupPercent: 15, maxMarkupPercent: 30 });
  assert.equal(priced.price, 288);
  assert.equal(source.price, 250);
});


test("recommends tiered admin markups at the agreed data thresholds", () => {
  assert.deepEqual(getRecommendedMarkup(3), { markupPercent: 125, tier: "small", label: "Обычный пакет · до 3 ГБ" });
  assert.deepEqual(getRecommendedMarkup("3.1"), { markupPercent: 85, tier: "medium", label: "Обычный пакет · 3–10 ГБ" });
  assert.equal(getRecommendedMarkup(10).markupPercent, 85);
  assert.equal(getRecommendedMarkup(10.1).markupPercent, 52.5);
  assert.equal(getRecommendedMarkup(undefined).markupPercent, 85);
});

test("calculates recommended admin prices and profit preview with upward whole-ruble rounding", () => {
  assert.equal(calculateRecommendedRetailPrice(200, 125), 450);
  assert.equal(calculateRecommendedRetailPrice(200, 85), 370);
  assert.equal(calculateRecommendedRetailPrice(200, 52.5), 305);
  assert.throws(() => calculateRecommendedRetailPrice(0, 125));
  assert.throws(() => calculateRecommendedRetailPrice(100, 201));
});


test("prices daily-quota eSIM by validity instead of treating daily allowance as total data", () => {
  const product = (days: number, name = "eSIM безлим. интернет 2 ГБ/день") =>
    getRecommendedMarkup(2, { name: name + " / " + days + " дн.", attributes: { validity_days: days } });
  assert.equal(product(3).markupPercent, 35);
  assert.equal(product(7).markupPercent, 25);
  assert.equal(product(15).markupPercent, 18);
  assert.equal(product(30).markupPercent, 10);
  assert.equal(product(60).markupPercent, 8);
  assert.equal(product(180).markupPercent, 5);
  assert.equal(product(365).tier, "daily");
  assert.equal(getRecommendedMarkup(2, { name: "Daily data 2GB per day", attributes: { validity_days: 30 } }).markupPercent, 10);
  assert.equal(getRecommendedMarkup(2, { name: "2 GB data bundle", attributes: { validity_days: 30 } }).markupPercent, 125);
});
