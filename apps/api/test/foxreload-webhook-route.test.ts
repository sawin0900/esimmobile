import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../src/app";

const services = {
  isConfigured: () => false,
  getCategories: async () => [],
  searchProducts: async () => [],
  getProduct: async () => null,
  getAllEsimProducts: async () => ({ items: [] }),
};

test("FoxReload webhook rejects a request when signing secret is not configured", async () => {
  const previous = process.env.FOXRELOAD_WEBHOOK_SECRET;
  delete process.env.FOXRELOAD_WEBHOOK_SECRET;
  const app = createApp(services, { logger: false });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/foxreload",
      headers: { "content-type": "application/json" },
      payload: JSON.stringify({ id: "evt-1", type: "order.completed", data: {} }),
    });
    assert.equal(response.statusCode, 503);
  } finally {
    await app.close();
    if (previous === undefined) delete process.env.FOXRELOAD_WEBHOOK_SECRET;
    else process.env.FOXRELOAD_WEBHOOK_SECRET = previous;
  }
});

test("FoxReload webhook rejects an invalid signature before touching the database", async () => {
  const previous = process.env.FOXRELOAD_WEBHOOK_SECRET;
  process.env.FOXRELOAD_WEBHOOK_SECRET = "test-secret";
  const app = createApp(services, { logger: false });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/foxreload",
      headers: {
        "content-type": "application/json",
        "x-webhook-signature": `t=${Math.floor(Date.now() / 1000)},v1=${"0".repeat(64)}`,
      },
      payload: JSON.stringify({ id: "evt-1", type: "order.completed", data: {} }),
    });
    assert.equal(response.statusCode, 401);
  } finally {
    await app.close();
    if (previous === undefined) delete process.env.FOXRELOAD_WEBHOOK_SECRET;
    else process.env.FOXRELOAD_WEBHOOK_SECRET = previous;
  }
});
