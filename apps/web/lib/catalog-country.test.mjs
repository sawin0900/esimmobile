import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  CATALOG_COUNTRY_CODES,
  countryCountLabel,
  countryFlagEmoji,
  countryFlagEmojis,
  getCountryCodes,
  getRegionalCoverage,
  hasCountryFlagImage,
  isRegionalCoverage,
  productIncludesCountry,
} from "./catalog-country.mjs";

test("splits and normalizes multi-country region codes", () => {
  assert.deepEqual(getCountryCodes(" us, ca,US "), ["US", "CA"]);
});

test("returns no codes for missing or non-string values", () => {
  assert.deepEqual(getCountryCodes(undefined), []);
  assert.deepEqual(getCountryCodes(null), []);
  assert.deepEqual(getCountryCodes(42), []);
});

test("matches a selected country inside a regional package", () => {
  assert.equal(productIncludesCountry("US,CA,MX", "ca"), true);
  assert.equal(productIncludesCountry("US,CA,MX", "GB"), false);
});

test("does not match partial country-code strings", () => {
  assert.equal(productIncludesCountry("AUS", "AU"), false);
});

test("resolves flags for all valid country codes and the EU region", () => {
  assert.equal(countryFlagEmoji("JP"), "🇯🇵");
  assert.equal(countryFlagEmoji("EU"), "🇪🇺");
  assert.equal(countryFlagEmojis("US, ca"), "🇺🇸🇨🇦");
  assert.equal(countryFlagEmoji("unknown"), "🌐");
});

test("every current catalog country code resolves to a bundled local SVG flag", async () => {
  assert.equal(new Set(CATALOG_COUNTRY_CODES).size, CATALOG_COUNTRY_CODES.length);
  for (const code of CATALOG_COUNTRY_CODES) {
    assert.equal(hasCountryFlagImage(code), true, `${code} must be recognized as a local flag`);
    const flag = await readFile(new URL(`../public/flags/${code}.svg`, import.meta.url), "utf8");
    assert.match(flag, /<svg\b/i, `${code} must have a valid local SVG`);
  }
  assert.equal(hasCountryFlagImage(" gb "), true);
  assert.equal(hasCountryFlagImage("ZZ"), false);
});

test("regional plans use a globe summary while retaining their country count", () => {
  assert.equal(isRegionalCoverage("AT,BE,CH"), true);
  assert.equal(isRegionalCoverage("EU"), true);
  assert.equal(isRegionalCoverage("CH"), false);
  assert.deepEqual(getRegionalCoverage("AT,BE,CH", "eSIM Европа, 30+ стран"), {
    name: "Европа",
    countryCount: 3,
  });
  assert.deepEqual(getRegionalCoverage("AT,BE,CH"), { name: "Регион", countryCount: 3 });
  assert.deepEqual(getRegionalCoverage("EU"), { name: "Европа", countryCount: null });
  assert.equal(countryCountLabel(34), "34 страны");
  assert.equal(countryCountLabel(12), "12 стран");
});

test("an empty selected country does not restrict results", () => {
  assert.equal(productIncludesCountry("US,CA", ""), true);
});
