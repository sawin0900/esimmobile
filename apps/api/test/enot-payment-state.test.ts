import assert from "node:assert/strict";
import test from "node:test";
import { createEnotMarkPaidHandler } from "../src/lib/enot-payment-state";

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
    order: {
      update: async (args: any) => { calls.push({ method: "order.update", args }); return {}; },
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

test("already-paid ENOT payment does not repeat the order transition", async () => {
  const { db, calls } = fakeDb({ status: "PAID" }, 0);
  await createEnotMarkPaidHandler(db)("payment-1", { credited: null, payTime: null });
  assert.equal(calls.some(call => call.method === "order.update"), false);
});
