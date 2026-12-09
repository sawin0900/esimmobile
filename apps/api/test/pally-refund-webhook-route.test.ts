import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";

const services: CatalogServices = { isConfigured: () => false, getCategories: async () => [], searchProducts: async () => [], getProduct: async () => null, getAllEsimProducts: async () => ({ items: [] }) };

test("Pally refund route stores a sanitized verified refund event", async () => {
  const token = "refund-route-test-token";
  const stored: any[] = [];
  const app = createApp(services, {
    logger: false,
    pallyRefundWebhook: {
      apiToken: token,
      getPaymentByOrderId: async orderId => ({ id: "payment-1", orderId, amount: "50.00", currency: "RUB", pallyBillId: "bill-1", status: "PAID" }),
      getPaymentByBillId: async () => ({ id: "payment-1", orderId: "order-1", amount: "50.00", currency: "RUB", pallyBillId: "bill-1", status: "PAID" }),
      getRefundStatus: async () => ({ id: "refund-1", status: "SUCCESS", amount: "50.00", currency: "RUB", entity_type: "payment", entity_id: "provider-payment-1", success: true }),
      markRefund: async () => "REFUNDED",
    },
    persistPallyWebhookEvent: async event => { stored.push(event); },
  });
  const fields: Record<string, string> = { Id: "refund-1", Amount: "50.00", Currency: "RUB", Status: "SUCCESS", InvId: "order-1", BillId: "bill-1", PaymentId: "provider-payment-1" };
  fields.SignatureValue = crypto.createHash("md5").update(`${fields.Amount}:${fields.Currency}:${fields.BillId}:${fields.PaymentId}:${fields.Id}:${token}`).digest("hex").toUpperCase();
  try {
    const response = await app.inject({ method: "POST", url: "/api/webhooks/pally/refund", headers: { "content-type": "application/x-www-form-urlencoded" }, payload: new URLSearchParams(fields).toString() });
    assert.equal(response.statusCode, 200);
    assert.equal(stored.length, 1);
    assert.equal(stored[0].verificationStatus, "VERIFIED_REFUND");
    assert.equal(stored[0].transactionId, "refund-1");
    assert.equal("SignatureValue" in stored[0].payload, false);
  } finally { await app.close(); }
});

test("rejects forged Pally refund callbacks and records rejection", async () => {
  const stored: any[] = [];
  const app = createApp(services, {
    logger: false,
    pallyRefundWebhook: {
      apiToken: "refund-route-test-token", getPaymentByOrderId: async () => null, getPaymentByBillId: async () => null,
      getRefundStatus: async () => ({}), markRefund: async () => "REFUNDED",
    },
    persistPallyWebhookEvent: async event => { stored.push(event); },
  });
  try {
    const response = await app.inject({ method: "POST", url: "/api/webhooks/pally/refund", headers: { "content-type": "application/x-www-form-urlencoded" }, payload: "Id=refund-1&SignatureValue=00000000000000000000000000000000" });
    assert.equal(response.statusCode, 401);
    assert.equal(stored[0].verificationStatus, "REJECTED");
    assert.equal(stored[0].reason, "invalid_signature");
  } finally { await app.close(); }
});
