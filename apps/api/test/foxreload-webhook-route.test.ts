import assert from "node:assert/strict";
import crypto from "node:crypto";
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


test("FoxReload webhook persists only safe order correlation metadata", async () => {
  const previous = process.env.FOXRELOAD_WEBHOOK_SECRET;
  const secret = "route-test-secret";
  process.env.FOXRELOAD_WEBHOOK_SECRET = secret;
  const stored: any[] = [];
  const app = createApp(services, {
    logger: false,
    persistFoxReloadWebhookEvent: async (data) => { stored.push(data); },
  });
  const payload = JSON.stringify({
    id: "0199a1c2-3d4e-7f50-8a6b-7c8d9e0f1a00",
    type: "order.completed",
    createdAt: "2026-12-08T19:00:00Z",
    data: {
      id: "0199a1c2-3d4e-7f50-8a6b-7c8d9e0f1a01",
      idempotencyKey: "local-order-123",
      status: "completed",
      items: [{ externalData: ["LPA:1$secret.activation.code"], note: { email: "private@example.test" } }],
    },
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = crypto.createHmac("sha256", secret).update(timestamp).update(".").update(payload).digest("hex");
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/foxreload",
      headers: {
        "content-type": "application/json",
        "x-webhook-signature": `t=${timestamp},v1=${signature}`,
        "x-webhook-event": "order.completed",
      },
      payload,
    });
    assert.equal(response.statusCode, 202);
    assert.equal(stored.length, 1);
    assert.equal(stored[0].remoteOrderId, "0199a1c2-3d4e-7f50-8a6b-7c8d9e0f1a01");
    assert.equal(stored[0].idempotencyKey, "local-order-123");
    assert.equal(JSON.stringify(stored[0].payload).includes("secret.activation.code"), false);
    assert.equal(JSON.stringify(stored[0].payload).includes("private@example.test"), false);
  } finally {
    await app.close();
    if (previous === undefined) delete process.env.FOXRELOAD_WEBHOOK_SECRET;
    else process.env.FOXRELOAD_WEBHOOK_SECRET = previous;
  }
});

test("FoxReload webhook rejects a mismatched event header", async () => {
  const previous = process.env.FOXRELOAD_WEBHOOK_SECRET;
  const secret = "route-test-secret";
  process.env.FOXRELOAD_WEBHOOK_SECRET = secret;
  const app = createApp(services, {
    logger: false,
    persistFoxReloadWebhookEvent: async () => { throw new Error("must not persist"); },
  });
  const payload = JSON.stringify({
    id: "0199a1c2-3d4e-7f50-8a6b-7c8d9e0f1a00",
    type: "order.completed",
    createdAt: "2026-12-08T19:00:00Z",
    data: { id: "0199a1c2-3d4e-7f50-8a6b-7c8d9e0f1a01", status: "completed" },
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = crypto.createHmac("sha256", secret).update(timestamp).update(".").update(payload).digest("hex");
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/foxreload",
      headers: {
        "content-type": "application/json",
        "x-webhook-signature": `t=${timestamp},v1=${signature}`,
        "x-webhook-event": "topup.credited",
      },
      payload,
    });
    assert.equal(response.statusCode, 400);
  } finally {
    await app.close();
    if (previous === undefined) delete process.env.FOXRELOAD_WEBHOOK_SECRET;
    else process.env.FOXRELOAD_WEBHOOK_SECRET = previous;
  }
});

test("internal fulfillment worker rejects requests without its secret", async () => {
  const previous = process.env.FULFILLMENT_WORKER_TOKEN;
  delete process.env.FULFILLMENT_WORKER_TOKEN;
  const app = createApp(services, { logger: false });
  try {
    const response = await app.inject({ method: "POST", url: "/api/internal/fulfillment/run" });
    assert.equal(response.statusCode, 401);
  } finally {
    await app.close();
    if (previous === undefined) delete process.env.FULFILLMENT_WORKER_TOKEN;
    else process.env.FULFILLMENT_WORKER_TOKEN = previous;
  }
});

test("internal fulfillment worker checks its secret before FoxReload configuration", async () => {
  const previous = process.env.FULFILLMENT_WORKER_TOKEN;
  process.env.FULFILLMENT_WORKER_TOKEN = "worker-test-secret";
  const app = createApp(services, { logger: false });
  try {
    const unauthorized = await app.inject({
      method: "POST",
      url: "/api/internal/fulfillment/run",
      headers: { authorization: "Bearer wrong-secret" },
    });
    assert.equal(unauthorized.statusCode, 401);
    const authorized = await app.inject({
      method: "POST",
      url: "/api/internal/fulfillment/run",
      headers: { authorization: "Bearer worker-test-secret" },
    });
    assert.equal(authorized.statusCode, 503);
  } finally {
    await app.close();
    if (previous === undefined) delete process.env.FULFILLMENT_WORKER_TOKEN;
    else process.env.FULFILLMENT_WORKER_TOKEN = previous;
  }
});
