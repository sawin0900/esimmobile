import assert from "node:assert/strict";
import test from "node:test";
import {
  deviceManufacturers,
  esimDevices,
  filterEsimDevices,
  getManufacturerCounts,
} from "./esim-devices.mjs";

test("search matches model names and model codes without regard to case", () => {
  const fixture = [
    { manufacturerId: "google", manufacturer: "Google Pixel", model: "Pixel 7", modelCode: "TEST-CODE" },
  ];

  assert.deepEqual(filterEsimDevices(fixture, { query: "pixel 7" }), fixture);
  assert.deepEqual(filterEsimDevices(fixture, { query: "test-code" }), fixture);
  assert.deepEqual(filterEsimDevices(fixture, { query: "missing" }), []);
});

test("manufacturer filters and counts include zero-count requested manufacturers", () => {
  const counts = getManufacturerCounts(esimDevices, deviceManufacturers);

  assert.deepEqual(counts, {
    apple: 57,
    samsung: 54,
    google: 34,
    xiaomi: 9,
    honor: 23,
    huawei: 3,
    motorola: 4,
    sony: 11,
    oneplus: 3,
    oppo: 4,
  });
  assert.equal(esimDevices.length, 202);
  assert.equal(filterEsimDevices(esimDevices, { manufacturerId: "google" }).length, 34);
  assert.equal(filterEsimDevices(esimDevices, { manufacturerId: "samsung" }).length, 54);
  assert.equal(new Set(esimDevices.map(({ id }) => id)).size, 202);
});

test("search and manufacturer filters are applied together", () => {
  assert.deepEqual(
    filterEsimDevices(esimDevices, { query: "pixel 7", manufacturerId: "google" }).map(({ model }) => model),
    ["Pixel 7a", "Pixel 7 Pro", "Pixel 7"],
  );
  assert.deepEqual(filterEsimDevices(esimDevices, { query: "iphone", manufacturerId: "google" }), []);
});

test("the Sony model code is searchable and incomplete evidence remains marked", () => {
  assert.deepEqual(
    filterEsimDevices(esimDevices, { query: "xq-ec54" }).map(({ model }) => model),
    ["Sony Xperia 1 VI"],
  );
  assert.ok(esimDevices.some(({ model, status }) => model === "Galaxy Z TriFold" && status === "needs_verification"));
  assert.ok(esimDevices.some(({ model, status }) => model.startsWith("iPad ") && status === "needs_verification"));
});

test("regional caveats remain explicit in the reviewed records", () => {
  const regionalDevices = esimDevices.filter(({ status }) => status === "regional_limitation");

  assert.ok(regionalDevices.some(({ details }) => details.includes("материкового Китая")));
  assert.ok(regionalDevices.some(({ details }) => details.includes("Японии")));
  assert.ok(esimDevices.some(({ details }) => details.includes("Австралии, Тайваня и Японии")));
  assert.ok(esimDevices.some(({ details }) => details.includes("страны продажи")));
});
