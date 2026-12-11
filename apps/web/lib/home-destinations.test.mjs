import assert from "node:assert/strict";
import test from "node:test";
import { filterHomeDestinations } from "./home-destinations.mjs";

test("uses available destination facets in the requested homepage order", () => {
  const available = filterHomeDestinations(["JP", "FR", "TR", "ES"]);

  assert.deepEqual(available, [
    { name: "Турция", code: "TR", image: "/images/turkey.jpg" },
    { name: "Япония", code: "JP", image: "/images/tokyo.jpg" },
    { name: "Франция", code: "FR", image: "/images/france-home.png" },
    { name: "Испания", code: "ES", image: "/images/spain-home.png" },
  ]);
});

test("returns no destinations for missing or invalid facets", () => {
  assert.deepEqual(filterHomeDestinations(undefined), []);
  assert.deepEqual(filterHomeDestinations(["unknown", null]), []);
});
