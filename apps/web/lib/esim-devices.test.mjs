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

  assert.equal(counts.apple, 3);
  assert.equal(counts.google, 4);
  assert.equal(counts.samsung, 0);
  assert.equal(filterEsimDevices(esimDevices, { manufacturerId: "google" }).length, 4);
  assert.equal(filterEsimDevices(esimDevices, { manufacturerId: "samsung" }).length, 0);
});

test("search and manufacturer filters are applied together", () => {
  assert.deepEqual(
    filterEsimDevices(esimDevices, { query: "pixel 7", manufacturerId: "google" }).map(({ model }) => model),
    ["Pixel 7", "Pixel 7 Pro"],
  );
  assert.deepEqual(filterEsimDevices(esimDevices, { query: "iphone", manufacturerId: "google" }), []);
});

test("regional caveats remain explicit in the reviewed records", () => {
  const regionalDevices = esimDevices.filter(({ status }) => status === "regional_limitation");

  assert.ok(regionalDevices.some(({ details }) => details.includes("материкового Китая")));
  assert.ok(regionalDevices.some(({ details }) => details.includes("Японии")));
  assert.ok(regionalDevices.some(({ details }) => details.includes("В США")));
});
