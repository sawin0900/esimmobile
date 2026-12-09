import assert from "node:assert/strict";
import test from "node:test";
import { hashToken, rateLimit } from "../src/lib/auth";

test("rate limit allows exactly the configured number of requests per key", () => {
  const key = `test:rate-limit:boundary:${crypto.randomUUID()}`;

  assert.equal(rateLimit(key, 2, 60_000), true);
  assert.equal(rateLimit(key, 2, 60_000), true);
  assert.equal(rateLimit(key, 2, 60_000), false);
  assert.equal(rateLimit(key, 2, 60_000), false);
});

test("rate limit counters are isolated by key", () => {
  const suffix = crypto.randomUUID();

  assert.equal(rateLimit(`test:rate-limit:login:${suffix}`, 1, 60_000), true);
  assert.equal(rateLimit(`test:rate-limit:login:${suffix}`, 1, 60_000), false);
  assert.equal(rateLimit(`test:rate-limit:register:${suffix}`, 1, 60_000), true);
});

test("rate limit starts a new window after the previous window expires", async () => {
  const key = `test:rate-limit:expiry:${crypto.randomUUID()}`;

  assert.equal(rateLimit(key, 1, 5), true);
  assert.equal(rateLimit(key, 1, 5), false);

  await new Promise((resolve) => setTimeout(resolve, 15));

  assert.equal(rateLimit(key, 1, 5), true);
});

test("hashed email rate-limit keys share a counter across different client IPs", () => {
  const email = `reset-target-${crypto.randomUUID()}@example.com`;
  const emailKey = `forgot-email:${hashToken(email.trim().toLowerCase())}`;

  assert.equal(rateLimit(emailKey, 3, 900_000), true);
  assert.equal(rateLimit(emailKey, 3, 900_000), true);
  assert.equal(rateLimit(emailKey, 3, 900_000), true);
  assert.equal(rateLimit(emailKey, 3, 900_000), false);
});
