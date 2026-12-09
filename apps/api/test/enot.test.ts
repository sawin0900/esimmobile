import assert from "node:assert/strict";
import test from "node:test";
import {
  createEnotClient,
  serializeEnotSignaturePayload,
  verifyEnotWebhookSignature,
} from "../src/services/enot";

const sample = {
  credited: "95.50",
  custom_fields: { user: 1 },
  invoice_id: "a3e9ff6f-c5c1-3bcd-854e-4bc995b1ae7a",
  order_id: "c78d8fe9-ab44-3f21-a37a-ce4ca269cb47",
  pay_service: "card",
  amount: "100.00",
  pay_time: "2023-04-06 16:27:59",
  payer_details: "553691******1279",
  status: "success",
  type: 1,
};

test("serializes webhook payload with sorted keys and ENOT Python separators", () => {
  assert.equal(
    serializeEnotSignaturePayload({ z: 1, custom_fields: { user: 1 }, amount: "100.00", a: "тест" }),
    '{"a": "тест", "amount": "100.00", "custom_fields": {"user": 1}, "z": 1}',
  );
});

test("verifies the official ENOT HMAC-SHA256 example", () => {
  assert.equal(
    verifyEnotWebhookSignature(sample, "e582b14dd13f8111711e3cb66a982fd7bff28a0ddece8bde14a34a5bb4449136", "example"),
    true,
  );
  assert.equal(
    verifyEnotWebhookSignature(sample, "0".repeat(64), "example"),
    false,
  );
  assert.equal(
    verifyEnotWebhookSignature(sample, "e582b14dd13f8111711e3cb66a982fd7bff28a0ddece8bde14a34a5bb4449136", "wrong"),
    false,
  );
  assert.equal(verifyEnotWebhookSignature(sample, "invalid", "example"), false);
});

test("loads ENOT payment tariffs using the shop API key", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const client = createEnotClient({
    shopId: "shop-id",
    apiKey: "test-shop-key",
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ data: { tariffs: [{ service: "sbp", currency: "RUB", status: "enabled" }] }, status: 200, status_check: true }), {
        status: 200, headers: { "content-type": "application/json" },
      });
    },
  });
  const tariffs = await client.getPaymentTariffs();
  assert.equal(tariffs.length, 1);
  assert.equal(tariffs[0].service, "sbp");
  assert.equal(calls[0].url, "https://api.enot.io/shops/shop-id/payment-tariffs");
  assert.equal(new Headers(calls[0].init?.headers).get("x-api-key"), "test-shop-key");
});

test("creates a RUB invoice with only the selected service and validates response URL", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const client = createEnotClient({
    shopId: "shop-id",
    apiKey: "test-shop-key",
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ data: { id: "invoice-1", url: "https://pay.enot.io/invoice-1", amount: 125, currency: "RUB" }, status: 200, status_check: true }), {
        status: 200, headers: { "content-type": "application/json" },
      });
    },
  });
  const result = await client.createInvoice({
    amount: "125.00",
    orderId: "local-order-1",
    currency: "RUB",
    hookUrl: "https://esimmobile.ru/api/webhooks/enot",
    successUrl: "https://esimmobile.ru/payment/success",
    failUrl: "https://esimmobile.ru/payment/fail",
    service: "sbp",
  });
  assert.equal(result.invoiceId, "invoice-1");
  assert.equal(result.paymentUrl, "https://pay.enot.io/invoice-1");
  assert.equal(calls[0].url, "https://api.enot.io/invoice/create");
  assert.equal(new Headers(calls[0].init?.headers).get("x-api-key"), "test-shop-key");
  const body = JSON.parse(String(calls[0].init?.body));
  assert.deepEqual(body.include_service, ["sbp"]);
  assert.equal(body.shop_id, "shop-id");
  assert.equal(body.order_id, "local-order-1");
  assert.equal(body.currency, "RUB");
});

test("does not call ENOT for missing credentials or insecure invoice URLs", async () => {
  let calls = 0;
  const unconfigured = createEnotClient({ fetchImpl: async () => {
    calls += 1;
    return new Response("{}", { status: 200 });
  } });
  assert.equal(unconfigured.isConfigured(), false);
  await assert.rejects(() => unconfigured.getPaymentTariffs(), /not configured/);

  const configured = createEnotClient({
    shopId: "shop-id",
    apiKey: "test-shop-key",
    fetchImpl: async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    },
  });
  await assert.rejects(() => configured.createInvoice({
    amount: "100", orderId: "order-1", currency: "RUB",
    hookUrl: "http://esimmobile.ru/api/webhooks/enot",
    successUrl: "https://esimmobile.ru/payment/success",
    failUrl: "https://esimmobile.ru/payment/fail",
    service: "card",
  }), /HTTPS/);
  assert.equal(calls, 0);
});
