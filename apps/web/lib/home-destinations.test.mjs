import assert from "node:assert/strict";
import test from "node:test";
import { filterHomeDestinations } from "./home-destinations.mjs";

test("uses catalog-wide destination facets in homepage display order", () => {
  const available = filterHomeDestinations(["JP", "GE", "TR"]);

  assert.deepEqual(available, [
    { name: "Турция", code: "TR", image: "/images/turkey.jpg" },
    { name: "Грузия", code: "GE", image: "/images/georgia.jpg" },
    { name: "Япония", code: "JP", image: "/images/tokyo.jpg" },
  ]);
});

test("returns no destinations for missing or invalid facets", () => {
  assert.deepEqual(filterHomeDestinations(undefined), []);
  assert.deepEqual(filterHomeDestinations(["unknown", null]), []);
});
