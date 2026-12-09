import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { createPallyClient, verifyPallyPostbackSignature } from "../src/services/pally";

test("verifies the Pally SUCCESS postback signature with constant-time comparison", () => {
  const apiToken = "pally-test-token";
  const OutSum = "123.45";
  const InvId = "local-order-123";
  const SignatureValue = crypto.createHash("md5")
    .update(`${OutSum}:${InvId}:${apiToken}`)
    .digest("hex")
    .toUpperCase();

  assert.equal(verifyPallyPostbackSignature({ OutSum, InvId, SignatureValue }, apiToken), true);
  assert.equal(verifyPallyPostbackSignature({ OutSum, InvId, SignatureValue: "0".repeat(32) }, apiToken), false);
  assert.equal(verifyPallyPostbackSignature({ OutSum, InvId, SignatureValue }, "wrong-token"), false);
  assert.equal(verifyPallyPostbackSignature({ OutSum, InvId }, apiToken), false);
});

test("creates a Pally bill with the configured shop ID and Bearer authentication", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const client = createPallyClient({
    apiToken: "test-pally-token",
    shopId: "shop-123",
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ bill_id: "bill-123", link_page_url: "https://pay.example/bill-123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });

  const result = await client.createBill({
    orderId: "local-order-123",
    amount: "123.45",
    currencyIn: "RUB",
    paymentMethod: "SBP",
    successUrl: "https://esimmobile.ru/payment/success",
    failUrl: "https://esimmobile.ru/payment/fail",
    resultUrl: "https://esimmobile.ru/api/webhooks/pally",
  });

  assert.equal((result as { bill_id: string }).bill_id, "bill-123");
  assert.equal(calls[0].url, "https://pal24.pro/api/v1/bill/create");
  assert.equal(calls[0].init?.method, "POST");
  const headers = new Headers(calls[0].init?.headers);
  assert.equal(headers.get("Authorization"), "Bearer test-pally-token");
  assert.equal(headers.get("Content-Type"), "application/x-www-form-urlencoded");
  const body = Object.fromEntries(new URLSearchParams(String(calls[0].init?.body)));
  assert.deepEqual(body, {
    amount: "123.45",
    shop_id: "shop-123",
    order_id: "local-order-123",
    currency_in: "RUB",
    type: "normal",
    payment_method: "SBP",
    success_url: "https://esimmobile.ru/payment/success",
    fail_url: "https://esimmobile.ru/payment/fail",
    result_url: "https://esimmobile.ru/api/webhooks/pally",
  });
});

test("checks payment status using the bill ID", async () => {
  const calls: string[] = [];
  const client = createPallyClient({
    apiToken: "test-pally-token",
    shopId: "shop-123",
    fetchImpl: async (url) => {
      calls.push(String(url));
      return new Response(JSON.stringify({ Status: "SUCCESS" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });

  await client.getPaymentStatus("bill-123");
  assert.equal(calls[0], "https://pal24.pro/api/v1/bill/status?id=bill-123");
});

test("checks refund status using the refund ID", async () => {
  const calls: string[] = [];
  const client = createPallyClient({
    apiToken: "test-pally-token", shopId: "shop-123",
    fetchImpl: async url => {
      calls.push(String(url));
      return new Response(JSON.stringify({ id: "refund-123", status: "SUCCESS", success: true }), {
        status: 200, headers: { "content-type": "application/json" },
      });
    },
  });
  await client.getRefundStatus("refund-123");
  assert.equal(calls[0], "https://pal24.pro/api/v1/refund/status?id=refund-123");
});

test("rejects unconfigured Pally and invalid or non-HTTPS bill inputs before network calls", async () => {
  let calls = 0;
  const unconfigured = createPallyClient({ fetchImpl: async () => {
    calls += 1;
    return new Response("{}", { status: 200 });
  } });
  assert.equal(unconfigured.isConfigured(), false);
  await assert.rejects(() => unconfigured.getPaymentStatus("bill-1"), /not configured/);

  const configured = createPallyClient({
    apiToken: "test-pally-token",
    shopId: "shop-123",
    fetchImpl: async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    },
  });
  const base = {
    orderId: "local-order-123",
    amount: "123.45",
    currencyIn: "RUB",
    paymentMethod: "BANK_CARD" as const,
    successUrl: "https://esimmobile.ru/payment/success",
    failUrl: "https://esimmobile.ru/payment/fail",
    resultUrl: "https://esimmobile.ru/api/webhooks/pally",
  };
  assert.throws(() => configured.createBill({ ...base, amount: "0" }), /positive decimal/);
  assert.throws(() => configured.createBill({ ...base, successUrl: "http://esimmobile.ru/payment/success" }), /HTTPS/);
  assert.equal(calls, 0);
});


test("times out stalled Pally API requests with a gateway timeout", async () => {
  const client = createPallyClient({
    apiToken: "test-pally-token",
    shopId: "shop-123",
    timeoutMs: 5,
    fetchImpl: async (_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      });
    }),
  });
  await assert.rejects(
    () => client.getPaymentStatus("bill-123"),
    (error: any) => error.statusCode === 504 && /timed out/.test(error.message),
  );
});
