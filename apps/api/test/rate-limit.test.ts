import assert from "node:assert/strict";
import test from "node:test";
import { createInMemoryRateLimitStore } from "../src/lib/rate-limit";

test("rate limit allows exactly the configured number of requests per key", async () => {
  const store = createInMemoryRateLimitStore();
  const key = `test:rate-limit:boundary:${crypto.randomUUID()}`;
  assert.equal(await store.consume(key, 2, 60_000), true);
  assert.equal(await store.consume(key, 2, 60_000), true);
  assert.equal(await store.consume(key, 2, 60_000), false);
  assert.equal(await store.consume(key, 2, 60_000), false);
});

test("rate limit counters are isolated by key", async () => {
  const store = createInMemoryRateLimitStore();
  const suffix = crypto.randomUUID();
  assert.equal(await store.consume(`test:rate-limit:login:${suffix}`, 1, 60_000), true);
  assert.equal(await store.consume(`test:rate-limit:login:${suffix}`, 1, 60_000), false);
  assert.equal(await store.consume(`test:rate-limit:register:${suffix}`, 1, 60_000), true);
});

test("rate limit resets exactly when the previous window expires", async () => {
  let now = 100;
  const store = createInMemoryRateLimitStore({ now: () => now });
  const key = `test:rate-limit:expiry:${crypto.randomUUID()}`;
  assert.equal(await store.consume(key, 1, 50), true);
  assert.equal(await store.consume(key, 1, 50), false);
  now = 150;
  assert.equal(await store.consume(key, 1, 50), true);
});

test("concurrent rate-limit checks never exceed the configured limit", async () => {
  const store = createInMemoryRateLimitStore();
  const key = `test:rate-limit:parallel:${crypto.randomUUID()}`;
  const decisions = await Promise.all(Array.from({ length: 25 }, () => store.consume(key, 7, 60_000)));
  assert.equal(decisions.filter(Boolean).length, 7);
});

test("separate client IP keys do not share a password-reset quota", async () => {
  const store = createInMemoryRateLimitStore();
  const suffix = crypto.randomUUID();
  assert.equal(await store.consume(`forgot:198.51.100.41:${suffix}`, 3, 300_000), true);
  assert.equal(await store.consume(`forgot:198.51.100.42:${suffix}`, 3, 300_000), true);
});

test("in-memory store fails closed rather than evicting active counters at capacity", async () => {
  const store = createInMemoryRateLimitStore({ maxEntries: 1 });
  assert.equal(await store.consume("first", 1, 60_000), true);
  await assert.rejects(store.consume("second", 1, 60_000), /capacity reached/);
});

test("in-memory store reclaims expired counters when capacity is reached", async () => {
  let now = 100;
  const store = createInMemoryRateLimitStore({ now: () => now, maxEntries: 1 });
  assert.equal(await store.consume("first", 1, 50), true);
  now = 150;
  assert.equal(await store.consume("second", 1, 50), true);
});
