import { test } from "node:test";
import assert from "node:assert/strict";
import { randomToken, hashToken } from "../src/lib/auth";
import { createInMemoryRateLimitStore } from "../src/lib/rate-limit";

test("randomToken generates a unique 256-bit hex token", () => {
  const first = randomToken();
  const second = randomToken();

  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, second);
});

test("hashToken returns a stable SHA-256 hash, not the raw token", () => {
  const token = randomToken();
  const firstHash = hashToken(token);

  assert.match(firstHash, /^[a-f0-9]{64}$/);
  assert.equal(firstHash, hashToken(token));
  assert.notEqual(firstHash, token);
});

test("in-memory rate-limit store enforces the configured request limit", async () => {
  const store = createInMemoryRateLimitStore();
  const key = `auth-test-${randomToken()}`;

  assert.equal(await store.consume(key, 2, 60000), true);
  assert.equal(await store.consume(key, 2, 60000), true);
  assert.equal(await store.consume(key, 2, 60000), false);
});

test("in-memory rate-limit store keeps separate counters for different keys", async () => {
  const store = createInMemoryRateLimitStore();
  const first = `auth-test-${randomToken()}`;
  const second = `auth-test-${randomToken()}`;

  assert.equal(await store.consume(first, 1, 60000), true);
  assert.equal(await store.consume(first, 1, 60000), false);
  assert.equal(await store.consume(second, 1, 60000), true);
});


test("Fastify trusts forwarded client IP only from the local reverse proxy", async () => {
  const { createApp } = await import("../src/app");
  const services = {
    isConfigured: () => false,
    getCategories: async () => [],
    searchProducts: async () => [],
    getProduct: async () => null,
    getAllEsimProducts: async () => ({ items: [] }),
  };
  const app = createApp(services, { logger: false });
  app.get("/__test/client-ip", async (request) => ({ ip: request.ip }));
  try {
    const spoofedDirect = await app.inject({
      method: "GET",
      url: "/__test/client-ip",
      remoteAddress: "198.51.100.27",
      headers: { "x-forwarded-for": "203.0.113.99" },
    });
    assert.equal(spoofedDirect.statusCode, 200);
    assert.deepEqual(spoofedDirect.json(), { ip: "198.51.100.27" });

    const fromTrustedProxy = await app.inject({
      method: "GET",
      url: "/__test/client-ip",
      remoteAddress: "127.0.0.1",
      headers: { "x-forwarded-for": "198.51.100.28" },
    });
    assert.equal(fromTrustedProxy.statusCode, 200);
    assert.deepEqual(fromTrustedProxy.json(), { ip: "198.51.100.28" });
  } finally {
    await app.close();
  }
});
