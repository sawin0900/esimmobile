import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";

const services: CatalogServices = {
  isConfigured: () => false,
  getCategories: async () => [],
  searchProducts: async () => [],
  getProduct: async () => null,
  getAllEsimProducts: async () => ({ items: [] }),
};

test("Pally webhook stores a sanitized verification record after checking a signed callback", async () => {
  const token = "admin-panel-test-pally-token";
  const stored: any[] = [];
  const app = createApp(services, {
    logger: false,
    pallyWebhook: {
      apiToken: token,
      getPaymentByOrderId: async orderId => ({
        id: "payment-1", orderId, amount: "123.45", currency: "RUB",
        pallyBillId: "bill-1", status: "PENDING", pallyTransactionId: null,
      }),
      getPaymentStatus: async () => ({ status: "SUCCESS", order_id: "order-1", amount: "123.45", currency_in: "RUB" }),
      markPaid: async () => undefined,
    },
    persistPallyWebhookEvent: async event => { stored.push(event); },
  });
  const fields: Record<string, string> = {
    OutSum: "123.45", InvId: "order-1", Status: "SUCCESS", TrsId: "transaction-1", CurrencyIn: "RUB",
  };
  fields.SignatureValue = crypto.createHash("md5").update(`${fields.OutSum}:${fields.InvId}:${token}`).digest("hex").toUpperCase();
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/pally",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: new URLSearchParams(fields).toString(),
    });
    assert.equal(response.statusCode, 200);
    assert.equal(stored.length, 1);
    assert.equal(stored[0].verificationStatus, "VERIFIED_PAID");
    assert.equal(stored[0].orderId, "order-1");
    assert.equal(stored[0].transactionId, "transaction-1");
    assert.equal("SignatureValue" in stored[0].payload, false);
  } finally {
    await app.close();
  }
});

test("Pally webhook records transient status lookup failures for admin review", async () => {
  const token = "admin-panel-test-pally-token";
  const stored: any[] = [];
  const app = createApp(services, {
    logger: false,
    pallyWebhook: {
      apiToken: token,
      getPaymentByOrderId: async orderId => ({
        id: "payment-1", orderId, amount: "123.45", currency: "RUB",
        pallyBillId: "bill-1", status: "PENDING", pallyTransactionId: null,
      }),
      getPaymentStatus: async () => { throw new Error("provider unavailable"); },
      markPaid: async () => undefined,
    },
    persistPallyWebhookEvent: async event => { stored.push(event); },
  });
  const fields: Record<string, string> = {
    OutSum: "123.45", InvId: "order-1", Status: "SUCCESS", TrsId: "transaction-2", CurrencyIn: "RUB",
  };
  fields.SignatureValue = crypto.createHash("md5").update(`${fields.OutSum}:${fields.InvId}:${token}`).digest("hex").toUpperCase();
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/pally",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: new URLSearchParams(fields).toString(),
    });
    assert.equal(response.statusCode, 503);
    assert.equal(stored.length, 1);
    assert.equal(stored[0].verificationStatus, "PROCESSING_ERROR");
    assert.equal(stored[0].reason, "Error");
  } finally {
    await app.close();
  }
});
