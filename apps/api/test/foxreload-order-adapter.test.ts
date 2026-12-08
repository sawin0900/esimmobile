import assert from "node:assert/strict";
import test from "node:test";
import { normalizeFoxReloadCreatedOrder, normalizeFoxReloadOrderResponse } from "../src/lib/foxreload-order-adapter";

test("normalizes a FoxReload list response by the exact idempotency key", () => {
  const response = { data: [
    { id: "other", idempotencyKey: "other-key", status: "created" },
    { id: "match", idempotencyKey: "local-1", status: "created" },
  ] };
  assert.deepEqual(normalizeFoxReloadOrderResponse(response, "local-1"), { id: "match", status: "created" });
});

test("rejects list responses without exact local correlation", () => {
  assert.equal(normalizeFoxReloadOrderResponse({ data: [{ id: "x", status: "created" }] }, "local-1"), null);
});

test("normalizes a created order response", () => {
  assert.deepEqual(normalizeFoxReloadCreatedOrder({ data: { id: "remote-1", status: "created" } }), {
    id: "remote-1", status: "created",
  });
});

test("rejects malformed created order response", () => {
  assert.throws(() => normalizeFoxReloadCreatedOrder({ data: {} }), /valid order/);
});
