import assert from "node:assert/strict";
import test from "node:test";
import { createEnotMarkPaidHandler, createEnotMarkRefundHandler } from "../src/lib/enot-payment-state";

function fakeDb(paymentOverrides: Record<string, unknown> = {}, updateCount = 1) {
  const calls: Array<{ method: string; args: any }> = [];
  const payment = {
    id: "payment-1",
    orderId: "order-1",
    provider: "ENOT",
    amount: { toString: () => "100.00" },
    status: "PENDING",
    ...paymentOverrides,
  };
  const tx: any = {
    payment: {
      findUnique: async (args: any) => { calls.push({ method: "payment.findUnique", args }); return payment; },
      updateMany: async (args: any) => { calls.push({ method: "payment.updateMany", args }); return { count: updateCount }; },
    },
    $queryRaw: async () => { calls.push({ method: "payment.lock", args: {} }); return []; },
    order: {
      update: async (args: any) => { calls.push({ method: "order.update", args }); return {}; },
      updateMany: async (args: any) => { calls.push({ method: "order.updateMany", args }); return { count: 1 }; },
    },
  };
  const db: any = {
    $transaction: async (callback: (tx: any) => Promise<unknown>) => callback(tx),
  };
  return { db, calls, payment };
}

test("ENOT paid callback queues the order for the existing fulfillment worker atomically", async () => {
  const { db, calls } = fakeDb();
  await createEnotMarkPaidHandler(db)("payment-1", { credited: "95.50", payTime: "2026-12-10 10:00:00" });
  const paymentUpdate = calls.find(call => call.method === "payment.updateMany");
  assert.deepEqual(paymentUpdate?.args.where, {
    id: "payment-1",
    provider: "ENOT",
    status: { in: ["CREATING", "PENDING", "BILL_CREATE_UNKNOWN"] },
  });
  assert.equal(paymentUpdate?.args.data.status, "PAID");
  assert.equal(paymentUpdate?.args.data.enotCommissionAmount, "4.50");
  const orderUpdate = calls.find(call => call.method === "order.update");
  assert.equal(orderUpdate?.args.where.id, "order-1");
  assert.equal(orderUpdate?.args.data.status, "paid");
  assert.equal(orderUpdate?.args.data.fulfillmentStatus, "QUEUED");
  assert.equal(orderUpdate?.args.data.fulfillmentError, null);
  assert.ok(orderUpdate?.args.data.fulfillmentUpdatedAt instanceof Date);
});

test("ENOT paid callback does not queue an order when payment state was already changed", async () => {
  const { db, calls } = fakeDb({ status: "PENDING" }, 0);
  await assert.rejects(
    () => createEnotMarkPaidHandler(db)("payment-1", { credited: null, payTime: null }),
    /state changed/,
  );
  assert.equal(calls.some(call => call.method === "order.update"), false);
});

test("already-paid legacy ENOT order is safely requeued when fulfillment never started", async () => {
  const { db, calls } = fakeDb({ status: "PAID" }, 0);
  await createEnotMarkPaidHandler(db)("payment-1", { credited: null, payTime: null });
  assert.equal(calls.some(call => call.method === "order.update"), false);
  const repair = calls.find(call => call.method === "order.updateMany");
  assert.deepEqual(repair?.args.where, {
    id: "order-1",
    status: "paid",
    fulfillmentStatus: "NOT_STARTED",
    foxReloadOrderId: null,
    payment: { is: { status: "PAID" } },
  });
  assert.equal(repair?.args.data.fulfillmentStatus, "QUEUED");
});

test("already-paid ENOT order repair does not reset orders already in progress", async () => {
  const { db, calls } = fakeDb({ status: "PAID" }, 0);
  await createEnotMarkPaidHandler(db)("payment-1", { credited: null, payTime: null });
  const repair = calls.find(call => call.method === "order.updateMany");
  assert.equal(repair?.args.where.fulfillmentStatus, "NOT_STARTED");
  assert.equal(repair?.args.where.foxReloadOrderId, null);
});


test("ENOT full refund uses exact amount comparison and locks payment before state changes", async () => {
  const { db, calls } = fakeDb({ status: "PAID", order: { fulfillmentStatus: "SUPPLIER_PAID" } });
  const result = await createEnotMarkRefundHandler(db)("payment-1", "100.00");
  assert.equal(result, "REFUNDED");
  assert.equal(calls[0].method, "payment.lock");
  const update = calls.find(call => call.method === "payment.updateMany");
  assert.equal(update?.args.data.status, "REFUNDED");
});

test("ENOT partial refund is held for manual review", async () => {
  const { db, calls } = fakeDb({ status: "PAID", order: { fulfillmentStatus: "SUPPLIER_PAID" } });
  const result = await createEnotMarkRefundHandler(db)("payment-1", "50.00");
  assert.equal(result, "REFUND_REVIEW");
  const update = calls.find(call => call.method === "payment.updateMany");
  assert.equal(update?.args.data.status, "REFUND_REVIEW");
  const orderUpdate = calls.find(call => call.method === "order.update");
  assert.equal(orderUpdate?.args.data.status, "payment_review");
});

test("ENOT full refund after eSIM delivery is held for manual supplier review", async () => {
  const { db, calls } = fakeDb({ status: "PAID", order: { fulfillmentStatus: "DELIVERED" } });
  const result = await createEnotMarkRefundHandler(db)("payment-1", "100.00");
  assert.equal(result, "REFUND_REVIEW");
  const update = calls.find(call => call.method === "payment.updateMany");
  assert.equal(update?.args.data.status, "REFUND_REVIEW");
  const orderUpdate = calls.find(call => call.method === "order.update");
  assert.equal(orderUpdate?.args.data.status, "payment_review");
});


test("ENOT over-refunds and malformed refund amounts fail closed to manual review", async () => {
  for (const amount of ["100.01", null, "1e2"]) {
    const { db, calls } = fakeDb({ status: "PAID", order: { fulfillmentStatus: "SUPPLIER_PAID" } });
    const result = await createEnotMarkRefundHandler(db)("payment-1", amount);
    assert.equal(result, "REFUND_REVIEW", String(amount));
    const update = calls.find(call => call.method === "payment.updateMany");
    assert.equal(update?.args.data.status, "REFUND_REVIEW", String(amount));
  }
});
