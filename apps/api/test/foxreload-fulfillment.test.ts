import assert from "node:assert/strict";
import test from "node:test";
import { fulfillPaidOrder, type FulfillmentOrder, type FoxReloadFulfillmentDependencies } from "../src/lib/foxreload-fulfillment";

function fixture(overrides: Partial<FulfillmentOrder> = {}, dependencyOverrides: Partial<FoxReloadFulfillmentDependencies> = {}) {
  const order: FulfillmentOrder = {
    id: "local-order-1",
    status: "paid",
    paymentStatus: "PAID",
    orderTotal: "100.00",
    paymentAmount: "100.00",
    productId: "fox-product-1",
    quantity: 1,
    foxReloadOrderId: null,
    fulfillmentStatus: "NOT_STARTED",
    ...overrides,
  };
  const calls: string[] = [];
  const deps: FoxReloadFulfillmentDependencies = {
    getLocalOrder: async () => { calls.push("get"); return order; },
    claimCreation: async () => { calls.push("claim-create"); return true; },
    findSupplierOrderByIdempotencyKey: async key => { calls.push("find:" + key); return null; },
    createSupplierOrder: async input => {
      calls.push("create:" + input.idempotencyKey);
      return { id: "supplier-order-1", status: "created" };
    },
    saveSupplierOrderId: async (_id, remoteId) => { calls.push("save:" + remoteId); order.foxReloadOrderId = remoteId; },
    claimSupplierPayment: async () => { calls.push("claim-pay"); return true; },
    paySupplierOrder: async id => { calls.push("pay:" + id); return { status: "paid" }; },
    markState: async (_id, state) => { calls.push("state:" + state); order.fulfillmentStatus = state; },
    ...dependencyOverrides,
  };
  return { deps, calls, order };
}

test("does not contact FoxReload before Pally payment is confirmed", async () => {
  const { deps, calls } = fixture({ status: "awaiting_payment", paymentStatus: "PENDING" });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "NOT_PAID" });
  assert.deepEqual(calls, ["get"]);
});

test("creates a supplier order, persists its ID, then pays the supplier", async () => {
  const { deps, calls } = fixture();
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "SUPPLIER_PAID", supplierOrderId: "supplier-order-1" });
  assert.deepEqual(calls, [
    "get", "claim-create", "find:local-order-1", "create:local-order-1",
    "save:supplier-order-1", "state:ORDER_CREATED", "claim-pay",
    "pay:supplier-order-1", "state:SUPPLIER_PAID",
  ]);
});

test("reuses an existing supplier order after a prior ambiguous create", async () => {
  const { deps, calls } = fixture({}, {
    findSupplierOrderByIdempotencyKey: async key => {
      calls.push("find:" + key);
      return { id: "supplier-existing", status: "created" };
    },
  });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "SUPPLIER_PAID", supplierOrderId: "supplier-existing" });
  assert.equal(calls.some(call => call.startsWith("create:")), false);
});

test("does not pay if the supplier order ID could not be persisted", async () => {
  const { deps, calls } = fixture({}, {
    saveSupplierOrderId: async () => { throw new Error("database unavailable"); },
  });
  await assert.rejects(() => fulfillPaidOrder("local-order-1", deps), /database unavailable/);
  assert.equal(calls.some(call => call.startsWith("pay:")), false);
});

test("parks an ambiguous supplier create outcome instead of creating again", async () => {
  const { deps, calls } = fixture({}, {
    createSupplierOrder: async () => { throw new Error("timeout"); },
  });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "CREATE_REVIEW" });
  assert.equal(calls.some(call => call.startsWith("pay:")), false);
  assert.equal(calls.at(-1), "state:CREATE_UNKNOWN");
});

test("parks an ambiguous supplier payment outcome and never repeats it automatically", async () => {
  let payCalls = 0;
  const { deps, order } = fixture({}, {
    paySupplierOrder: async () => { payCalls += 1; throw new Error("timeout"); },
  });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "PAYMENT_REVIEW" });
  assert.equal(order.fulfillmentStatus, "PAYMENT_UNKNOWN");
  const second = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(second, { state: "PAYMENT_REVIEW" });
  assert.equal(payCalls, 1);
});

test("honors an atomic creation lock and does not create concurrently", async () => {
  const { deps, calls } = fixture({}, { claimCreation: async () => false });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "IN_PROGRESS" });
  assert.equal(calls.some(call => call.startsWith("create:")), false);
});

test("does not pay twice after supplier payment has been recorded", async () => {
  const { deps, calls } = fixture({
    foxReloadOrderId: "supplier-order-1",
    fulfillmentStatus: "SUPPLIER_PAID",
  });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "SUPPLIER_PAID", supplierOrderId: "supplier-order-1" });
  assert.equal(calls.some(call => call.startsWith("pay:")), false);
});

test("does not debit FoxReload when the reconciled supplier order is already paid", async () => {
  const { deps, calls, order } = fixture({
    foxReloadOrderId: "supplier-order-1",
    fulfillmentStatus: "ORDER_CREATED",
  }, {
    findSupplierOrderByIdempotencyKey: async key => {
      calls.push("find:" + key);
      return { id: "supplier-order-1", status: "paid" };
    },
  });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "PAYMENT_REVIEW" });
  assert.equal(order.fulfillmentStatus, "PAYMENT_REVIEW");
  assert.equal(calls.some(call => call.startsWith("pay:")), false);
});

test("does not debit FoxReload when supplier status is unknown", async () => {
  const { deps, calls, order } = fixture({}, {
    findSupplierOrderByIdempotencyKey: async key => {
      calls.push("find:" + key);
      return { id: "supplier-order-1", status: "processing" };
    },
  });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "PAYMENT_REVIEW" });
  assert.equal(order.fulfillmentStatus, "PAYMENT_REVIEW");
  assert.equal(calls.some(call => call.startsWith("pay:")), false);
});

test("does not mark supplier payment complete without an explicit paid response", async () => {
  const { deps, calls, order } = fixture({}, {
    paySupplierOrder: async id => { calls.push("pay:" + id); return { status: "pending" }; },
  });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "PAYMENT_REVIEW" });
  assert.equal(order.fulfillmentStatus, "PAYMENT_UNKNOWN");
  assert.equal(calls.some(call => call === "state:SUPPLIER_PAID"), false);
});

test("does not mark supplier payment complete when response has no status", async () => {
  const { deps, calls, order } = fixture({}, {
    paySupplierOrder: async id => { calls.push("pay:" + id); return { success: true }; },
  });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "PAYMENT_REVIEW" });
  assert.equal(order.fulfillmentStatus, "PAYMENT_UNKNOWN");
  assert.equal(calls.some(call => call === "state:SUPPLIER_PAID"), false);
});


test("does not create or pay a FoxReload order when confirmed payment is below 100% of order total", async () => {
  const { deps, calls, order } = fixture({ paymentAmount: "99.99" });
  const result = await fulfillPaidOrder("local-order-1", deps);
  assert.deepEqual(result, { state: "PAYMENT_REVIEW" });
  assert.equal(order.fulfillmentStatus, "PAYMENT_REVIEW");
  assert.deepEqual(calls, ["get", "state:PAYMENT_REVIEW"]);
});

test("fails closed when the full order total or confirmed payment amount is missing", async () => {
  for (const overrides of [{ orderTotal: null }, { paymentAmount: null }]) {
    const { deps, calls } = fixture(overrides);
    const result = await fulfillPaidOrder("local-order-1", deps);
    assert.deepEqual(result, { state: "PAYMENT_REVIEW" });
    assert.deepEqual(calls, ["get", "state:PAYMENT_REVIEW"]);
  }
});
