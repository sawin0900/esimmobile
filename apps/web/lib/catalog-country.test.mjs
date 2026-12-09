import assert from "node:assert/strict";
import test from "node:test";
import { countryFlagEmoji, countryFlagEmojis, getCountryCodes, productIncludesCountry } from "./catalog-country.mjs";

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

test("an empty selected country does not restrict results", () => {
  assert.equal(productIncludesCountry("US,CA", ""), true);
});
