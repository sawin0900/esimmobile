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
