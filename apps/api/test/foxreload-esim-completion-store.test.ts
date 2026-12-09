import assert from "node:assert/strict";
import test from "node:test";
import { createPrismaEsimCompletionStore } from "../src/lib/foxreload-esim-completion-store";

test("does not automatically reclaim REVIEW webhook events", async () => {
  const calls: any[] = [];
  const db: any = {
    foxReloadWebhookEvent: {
      updateMany: async (args: any) => { calls.push(args); return { count: 0 }; },
    },
  };
  const store = createPrismaEsimCompletionStore(async () => { throw new Error("not used"); }, db);
  assert.equal(await store.claimEvent("event-review"), false);
  assert.deepEqual(calls[0].where.OR, [
    { status: "RECEIVED" },
    { status: "PROCESSING", processingStartedAt: { lt: calls[0].where.OR[1].processingStartedAt.lt } },
  ]);
});


test("does not persist activation data if the payment is no longer fully confirmed", async () => {
  let creates = 0;
  let orderUpdated = false;
  const lockCalls: string[] = [];
  const db: any = {
    order: { findUnique: async () => ({
      id: "local-order-1", userId: "user-1", status: "paid", fulfillmentStatus: "SUPPLIER_PAID",
      total: { toString: () => "100.00" }, payment: { status: "PAID", amount: { toString: () => "99.99" } },
    }) },
    esim: { findUnique: async () => null, create: async () => { creates++; } },
    $transaction: async (fn: any) => fn({
      payment: { findUnique: async () => ({ id: "payment-1" }) },
      $queryRaw: async () => { lockCalls.push("payment-locked"); return []; },
      order: {
        findUnique: async () => { lockCalls.push("order-read"); return ({
          id: "local-order-1", userId: "user-1", status: "paid", fulfillmentStatus: "SUPPLIER_PAID",
          total: { toString: () => "100.00" }, payment: { status: "PAID", amount: { toString: () => "99.99" } },
        }); },
        updateMany: async () => { orderUpdated = true; return { count: 1 }; },
      },
      esim: { findUnique: async () => null, create: async () => { creates++; } },
    }),
  };
  const store = createPrismaEsimCompletionStore(async () => { throw new Error("not used"); }, db);
  await assert.rejects(() => store.saveDeliveries({
    orderId: "local-order-1", userId: "user-1",
    deliveries: [{ remoteItemId: "remote-item-1", encryptedPayload: "cipher", encryptionIv: "iv", encryptionAuthTag: "tag" }],
  }), /Full customer payment/);
  assert.equal(creates, 0);
  assert.equal(orderUpdated, false);
  assert.deepEqual(lockCalls, ["payment-locked", "order-read"]);
});
