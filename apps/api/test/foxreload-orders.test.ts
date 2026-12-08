import assert from "node:assert/strict";
import test from "node:test";
import { createFoxReloadOrdersClient } from "../src/services/foxreload";

function mockResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("creates a supplier order with a stable idempotency key and RUB context", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const client = createFoxReloadOrdersClient({
    apiKey: "test-api-key-long-enough",
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      return mockResponse({ id: "supplier-order-1", status: "active" });
    },
  });

  const result = await client.createOrder({
    idempotencyKey: "esimmobile-local-order-123",
    items: [{ itemId: "product-esim-1", quantity: 1 }],
  });

  assert.deepEqual(result, { id: "supplier-order-1", status: "active" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://public-api.foxreload.com/api/orders/");
  assert.equal(calls[0].init?.method, "POST");
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), {
    idempotencyKey: "esimmobile-local-order-123",
    items: [{ itemId: "product-esim-1", quantity: 1 }],
  });
  const headers = new Headers(calls[0].init?.headers);
  assert.equal(headers.get("X-Currency"), "rub");
  assert.equal(headers.get("X-Language"), "ru");
  assert.equal(headers.get("X-API-Key"), "test-api-key-long-enough");
  assert.equal(headers.get("Content-Type"), "application/json");
});

test("pays an existing balance-priced supplier order without a payment body", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const client = createFoxReloadOrdersClient({
    apiKey: "test-api-key-long-enough",
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      return mockResponse({ id: "supplier-order-1", status: "paid" });
    },
  });

  await client.payOrder("supplier-order-1");

  assert.equal(calls[0].url, "https://public-api.foxreload.com/api/orders/supplier-order-1/pay");
  assert.equal(calls[0].init?.method, "POST");
  assert.equal(calls[0].init?.body, undefined);
});

test("gets a supplier order by ID", async () => {
  const calls: string[] = [];
  const client = createFoxReloadOrdersClient({
    apiKey: "test-api-key-long-enough",
    fetchImpl: async (url) => {
      calls.push(String(url));
      return mockResponse({ id: "supplier-order-1", status: "completed", items: [] });
    },
  });

  const result = await client.getOrder("supplier-order-1");

  assert.equal(calls[0], "https://public-api.foxreload.com/api/orders/supplier-order-1");
  assert.equal((result as { status: string }).status, "completed");
});

test("rejects invalid order input before making a supplier request", async () => {
  let calls = 0;
  const client = createFoxReloadOrdersClient({
    apiKey: "test-api-key-long-enough",
    fetchImpl: async () => {
      calls += 1;
      return mockResponse({});
    },
  });

  assert.throws(() => client.createOrder({ idempotencyKey: "", items: [{ itemId: "x", quantity: 1 }] }), /idempotencyKey/);
  assert.throws(() => client.createOrder({ idempotencyKey: "local-1", items: [] }), /1–10 items/);
  assert.throws(() => client.createOrder({ idempotencyKey: "local-1", items: [{ itemId: "x", quantity: 0 }] }), /positive integer/);
  assert.equal(calls, 0);
});

test("maps supplier rate limits to a retryable service error", async () => {
  const client = createFoxReloadOrdersClient({
    apiKey: "test-api-key-long-enough",
    fetchImpl: async () => new Response("Too Many Requests", {
      status: 429,
      headers: { "Retry-After": "2" },
    }),
  });

  await assert.rejects(
    () => client.getOrder("supplier-order-1"),
    (error: any) => error.statusCode === 503 && error.retryAfter === "2",
  );
});


test("finds an existing supplier order after an ambiguous create timeout", async () => {
  const calls: string[] = [];
  const client = createFoxReloadOrdersClient({
    apiKey: "test-api-key-long-enough",
    fetchImpl: async (url) => {
      calls.push(String(url));
      return mockResponse({ items: [{ id: "supplier-order-1", idempotencyKey: "local-order-123" }] });
    },
  });

  await client.findOrderByIdempotencyKey("local-order-123");

  assert.equal(
    calls[0],
    "https://public-api.foxreload.com/api/orders/?idempotencyKey=local-order-123&limit=1",
  );
});
