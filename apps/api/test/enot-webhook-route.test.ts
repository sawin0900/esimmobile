import assert from "node:assert/strict";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";

const services: CatalogServices = {
  isConfigured: () => false,
  getCategories: async () => [],
  searchProducts: async () => [],
  getProduct: async () => null,
  getAllEsimProducts: async () => ({ items: [] }),
};

const payload = {
  invoice_id: "invoice-1",
  order_id: "order-1",
  status: "success",
  amount: "100.00",
  currency: "RUB",
  credited: "95.50",
  pay_service: "card",
  pay_time: "2026-12-10 10:00:00",
  payer_details: "masked-payer-data",
  type: 1,
  code: 1,
};

test("ENOT webhook persists a sanitized event after signature and payment validation", async () => {
  const stored: any[] = [];
  const app = createApp(services, {
    logger: false,
    enotWebhook: {
      verifySignature: () => true,
      getPaymentByOrderId: async orderId => ({
        id: "payment-1", orderId, provider: "ENOT", amount: "100.00", currency: "RUB", invoiceId: "invoice-1", status: "PENDING",
      }),
      markPaid: async () => undefined,
      markFailed: async () => undefined,
      markRefund: async () => "REFUNDED",
    },
    persistEnotWebhookEvent: async event => { stored.push(event); },
  });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/enot",
      headers: { "content-type": "application/json", "x-api-sha256-signature": "a".repeat(64) },
      payload,
    });
    assert.equal(response.statusCode, 200);
    assert.equal(stored.length, 1);
    assert.equal(stored[0].processingStatus, "VERIFIED_PAID");
    assert.equal(stored[0].signatureValid, true);
    assert.equal(stored[0].invoiceId, "invoice-1");
    assert.equal("payer_details" in stored[0].payload, false);
  } finally {
    await app.close();
  }
});

test("ENOT webhook rejects invalid signatures and does not change payment state", async () => {
  let lookups = 0;
  const stored: any[] = [];
  const app = createApp(services, {
    logger: false,
    enotWebhook: {
      verifySignature: () => false,
      getPaymentByOrderId: async () => { lookups += 1; return null; },
      markPaid: async () => undefined,
      markFailed: async () => undefined,
      markRefund: async () => "REFUNDED",
    },
    persistEnotWebhookEvent: async event => { stored.push(event); },
  });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/enot",
      headers: { "content-type": "application/json", "x-api-sha256-signature": "0".repeat(64) },
      payload,
    });
    assert.equal(response.statusCode, 401);
    assert.equal(lookups, 0);
    assert.equal(stored.length, 1);
    assert.equal(stored[0].processingStatus, "REJECTED");
    assert.equal(stored[0].signatureValid, false);
  } finally {
    await app.close();
  }
});


test("ENOT refund review is persisted distinctly from an ordinary acknowledgement", async () => {
  const stored: any[] = [];
  const app = createApp(services, {
    logger: false,
    enotWebhook: {
      verifySignature: () => true,
      getPaymentByOrderId: async orderId => ({
        id: "payment-1", orderId, provider: "ENOT", amount: "100.00", currency: "RUB", invoiceId: "invoice-1", status: "PAID",
      }),
      markPaid: async () => undefined,
      markFailed: async () => undefined,
      markRefund: async () => "REFUND_REVIEW",
    },
    persistEnotWebhookEvent: async event => { stored.push(event); },
  });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/enot",
      headers: { "content-type": "application/json", "x-api-sha256-signature": "a".repeat(64) },
      payload: { ...payload, status: "refund", type: 2, code: 20, refund_amount: "100.00" },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(stored.length, 1);
    assert.equal(stored[0].processingStatus, "REFUND_REVIEW");
    assert.equal(stored[0].reason, "refund_review");
  } finally {
    await app.close();
  }
});
