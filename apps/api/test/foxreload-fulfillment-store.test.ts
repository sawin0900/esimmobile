import assert from "node:assert/strict";
import test from "node:test";
import { createPrismaFulfillmentStore } from "../src/lib/foxreload-fulfillment-store";

function fakeDb() {
  const calls: Array<{ method: string; args: any }> = [];
  const db: any = {
    order: {
      findUnique: async (args: any) => {
        calls.push({ method: "findUnique", args });
        return {
          id: "local-1", status: "paid", productId: "product-1", quantity: 1,
          foxReloadOrderId: null, fulfillmentStatus: "NOT_STARTED",
          total: { toString: () => "100.00" },
          payment: { status: "PAID", amount: { toString: () => "100.00" } },
        };
      },
      updateMany: async (args: any) => {
        calls.push({ method: "updateMany", args });
        return { count: 1 };
      },
      update: async (args: any) => { calls.push({ method: "update", args }); return {}; },
    },
  };
  return { db, calls };
}

test("loads fulfillment state together with the confirmed local payment", async () => {
  const { db, calls } = fakeDb();
  const store = createPrismaFulfillmentStore(db);
  const order = await store.getLocalOrder("local-1");
  assert.equal(order?.paymentStatus, "PAID");
  assert.equal(order?.orderTotal, "100.00");
  assert.equal(order?.paymentAmount, "100.00");
  assert.equal(order?.fulfillmentStatus, "NOT_STARTED");
  assert.equal(calls[0].args.include.payment, true);
});

test("claims creation with a PostgreSQL compare-and-set update", async () => {
  const { db, calls } = fakeDb();
  const store = createPrismaFulfillmentStore(db);
  assert.equal(await store.claimCreation("local-1"), true);
  assert.deepEqual(calls[0].args.where, {
    id: "local-1", status: "paid", fulfillmentStatus: { in: ["NOT_STARTED", "QUEUED"] }, foxReloadOrderId: null, payment: { is: { status: "PAID" } },
  });
  assert.equal(calls[0].args.data.fulfillmentStatus, "CREATING");
});

test("claims supplier payment only from ORDER_CREATED and records PAYING first", async () => {
  const { db, calls } = fakeDb();
  const store = createPrismaFulfillmentStore(db);
  assert.equal(await store.claimSupplierPayment("local-1"), true);
  assert.deepEqual(calls[0].args.where, {
    id: "local-1", status: "paid", fulfillmentStatus: "ORDER_CREATED", foxReloadOrderId: { not: null }, payment: { is: { status: "PAID" } },
  });
  assert.equal(calls[0].args.data.fulfillmentStatus, "PAYING");
});

test("requires the supplier ID to be saved while creation is claimed", async () => {
  const { db, calls } = fakeDb();
  const store = createPrismaFulfillmentStore(db);
  await store.saveSupplierOrderId("local-1", "remote-1");
  assert.deepEqual(calls[0].args.where, {
    id: "local-1", status: "paid", fulfillmentStatus: "CREATING", foxReloadOrderId: null, payment: { is: { status: "PAID" } },
  });
  assert.equal(calls[0].args.data.foxReloadOrderId, "remote-1");
});

test("rejects supplier ID persistence when the compare-and-set did not update a row", async () => {
  const { db } = fakeDb();
  db.order.updateMany = async () => ({ count: 0 });
  const store = createPrismaFulfillmentStore(db);
  await assert.rejects(() => store.saveSupplierOrderId("local-1", "remote-1"), /Could not safely persist/);
});
