import assert from "node:assert/strict";
import test from "node:test";
import { rateLimit } from "../src/lib/auth";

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

test("separate client IP keys do not share a password-reset quota", () => {
  const suffix = crypto.randomUUID();
  assert.equal(rateLimit(`forgot:198.51.100.41:${suffix}`, 3, 300_000), true);
  assert.equal(rateLimit(`forgot:198.51.100.42:${suffix}`, 3, 300_000), true);
});
