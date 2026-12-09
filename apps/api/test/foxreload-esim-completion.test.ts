import assert from "node:assert/strict";
import test from "node:test";
import { processFoxReloadEsimCompletion, decryptStoredEsim, type EsimCompletionDependencies } from "../src/lib/foxreload-esim-completion";

const key = "b".repeat(64);
const remote = {
  id: "remote-order-1",
  idempotencyKey: "local-order-1",
  status: "completed",
  items: [{
    id: "remote-item-1",
    product: { id: "product-esim-1", deliveryType: "esim" },
    quantity: 1,
    externalData: ["LPA:1$server$token"],
    externalId: "8901000000000000000",
    fulfillmentStatus: "completed",
    error: null,
  }],
};

function fixture(overrides: Partial<EsimCompletionDependencies> = {}) {
  const calls: string[] = [];
  let eventStatus = "RECEIVED";
  let saved: any = null;
  const deps: EsimCompletionDependencies = {
    getEvent: async () => ({ id: "event-1", remoteOrderId: "remote-order-1", idempotencyKey: "local-order-1", status: eventStatus }),
    claimEvent: async () => true,
    getLocalOrder: async () => ({
      id: "local-order-1", userId: "user-1", productId: "product-esim-1", quantity: 1, status: "paid", paymentStatus: "PAID",
      orderTotal: "100.00", paymentAmount: "100.00",
      foxReloadOrderId: "remote-order-1", fulfillmentStatus: "SUPPLIER_PAID",
    }),
    getSupplierOrder: async () => remote,
    saveDeliveries: async input => { calls.push("save"); saved = input; },
    markEventProcessed: async () => { calls.push("processed"); eventStatus = "PROCESSED"; },
    markEventFailed: async (_id, error) => { calls.push("failed:" + error); eventStatus = "FAILED"; },
    ...overrides,
  };
  return { deps, calls, get saved() { return saved; }, get eventStatus() { return eventStatus; } };
}

test("stores eSIM activation data encrypted after matching a paid local order", async () => {
  const f = fixture();
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "PROCESSED", count: 1 });
  assert.equal(f.calls[0], "save");
  assert.equal(f.saved.deliveries[0].encryptedPayload.includes("LPA:1"), false);
  assert.deepEqual(decryptStoredEsim(f.saved.deliveries[0], key), {
    activationCodes: ["LPA:1$server$token"],
    iccid: "8901000000000000000",
  });
  assert.equal(f.eventStatus, "PROCESSED");
});

test("rejects completion events not linked to a confirmed paid local order", async () => {
  const f = fixture({
    getLocalOrder: async () => ({
      id: "local-order-1", userId: "user-1", productId: "product-esim-1", quantity: 1, status: "awaiting_payment", paymentStatus: "PENDING",
      orderTotal: "100.00", paymentAmount: "0.00",
      foxReloadOrderId: "remote-order-1", fulfillmentStatus: "SUPPLIER_PAID",
    }),
  });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "REVIEW" });
  assert.equal(f.calls.some(call => call === "save"), false);
});

test("rejects supplier order mismatch", async () => {
  const f = fixture({ getSupplierOrder: async () => ({ ...remote, idempotencyKey: "someone-elses-order" }) });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "NOT_READY" });
  assert.equal(f.calls.some(call => call === "save"), false);
});

test("does not process a duplicate completed event", async () => {
  const f = fixture({ getEvent: async () => ({ id: "event-1", remoteOrderId: "remote-order-1", idempotencyKey: "local-order-1", status: "PROCESSED" }) });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "ALREADY_PROCESSED" });
  assert.equal(f.calls.length, 0);
});

test("does not store incomplete supplier activation data", async () => {
  const f = fixture({ getSupplierOrder: async () => ({ ...remote, items: [{ ...remote.items[0], externalData: [] }] }) });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "REVIEW" });
  assert.equal(f.calls.some(call => call === "save"), false);
});

test("does not start completion processing if another worker owns the event lease", async () => {
  const f = fixture({ claimEvent: async () => false });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "NOT_READY" });
  assert.equal(f.calls.length, 0);
});

test("rejects completion data until supplier payment is recorded locally", async () => {
  const f = fixture({
    getLocalOrder: async () => ({
      id: "local-order-1", userId: "user-1", productId: "product-esim-1", quantity: 1, status: "paid", paymentStatus: "PAID",
      orderTotal: "100.00", paymentAmount: "100.00",
      foxReloadOrderId: "remote-order-1", fulfillmentStatus: "PAYING",
    }),
  });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "REVIEW" });
  assert.equal(f.calls.some(call => call === "save"), false);
});


test("rejects a completed supplier order for a different product", async () => {
  const f = fixture({
    getSupplierOrder: async () => ({
      ...remote,
      items: [{ ...remote.items[0], product: { id: "different-product", deliveryType: "esim" } }],
    }),
  });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "REVIEW" });
  assert.equal(f.calls.some(call => call === "save"), false);
});

test("rejects a completed supplier order with a different quantity", async () => {
  const f = fixture({
    getLocalOrder: async () => ({
      id: "local-order-1", userId: "user-1", productId: "product-esim-1", quantity: 2,
      status: "paid", paymentStatus: "PAID", orderTotal: "100.00", paymentAmount: "100.00",
      foxReloadOrderId: "remote-order-1", fulfillmentStatus: "SUPPLIER_PAID",
    }),
  });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "REVIEW" });
  assert.equal(f.calls.some(call => call === "save"), false);
});


test("does not deliver eSIM when a confirmed payment is less than the full order total", async () => {
  const f = fixture({ getLocalOrder: async () => ({
    id: "local-order-1", userId: "user-1", productId: "product-esim-1", quantity: 1,
    status: "paid", paymentStatus: "PAID", orderTotal: "100.00", paymentAmount: "99.99",
    foxReloadOrderId: "remote-order-1", fulfillmentStatus: "SUPPLIER_PAID",
  }) });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "REVIEW" });
  assert.equal(f.calls.some(call => call === "save"), false);
});

test("does not deliver eSIM when payment is greater than the exact order total", async () => {
  const f = fixture({ getLocalOrder: async () => ({
    id: "local-order-1", userId: "user-1", productId: "product-esim-1", quantity: 1,
    status: "paid", paymentStatus: "PAID", orderTotal: "100.00", paymentAmount: "100.01",
    foxReloadOrderId: "remote-order-1", fulfillmentStatus: "SUPPLIER_PAID",
  }) });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "REVIEW" });
  assert.equal(f.calls.some(call => call === "save"), false);
});


test("allows a safe retry after eSIM delivery committed but event acknowledgement did not", async () => {
  const f = fixture({
    getLocalOrder: async () => ({
      id: "local-order-1", userId: "user-1", productId: "product-esim-1", quantity: 1,
      status: "completed", paymentStatus: "PAID", orderTotal: "100.00", paymentAmount: "100.00",
      foxReloadOrderId: "remote-order-1", fulfillmentStatus: "DELIVERED",
    }),
  });
  const result = await processFoxReloadEsimCompletion("event-1", f.deps, key);
  assert.deepEqual(result, { state: "PROCESSED", count: 1 });
  assert.equal(f.calls[0], "save");
});
