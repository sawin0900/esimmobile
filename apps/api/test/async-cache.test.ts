import assert from "node:assert/strict";
import test from "node:test";
import { createAsyncKeyedTtlCache, createAsyncStaleTtlCache, createAsyncTtlCache } from "../src/lib/async-cache";

test("TTL cache coalesces concurrent loads and reuses the cached result", async () => {
  let calls = 0;
  let resolve!: (value: string[]) => void;
  const cache = createAsyncTtlCache(() => {
    calls += 1;
    return new Promise<string[]>(done => { resolve = done; });
  }, 60000);

  const first = cache();
  const second = cache();
  resolve(["catalog"]);
  assert.deepEqual(await first, ["catalog"]);
  assert.deepEqual(await second, ["catalog"]);
  assert.deepEqual(await cache(), ["catalog"]);
  assert.equal(calls, 1);
});

test("keyed TTL cache isolates keys and coalesces requests for the same key", async () => {
  const calls: string[] = [];
  const cache = createAsyncKeyedTtlCache(async key => {
    calls.push(key);
    return { key };
  }, 60000, 2);

  const [a1, a2] = await Promise.all([cache("a"), cache("a")]);
  assert.deepEqual(a1, { key: "a" });
  assert.deepEqual(a2, { key: "a" });
  assert.deepEqual(await cache("b"), { key: "b" });
  assert.deepEqual(await cache("a"), { key: "a" });
  assert.deepEqual(calls, ["a", "b"]);
});

test("keyed TTL cache bounds the number of cached keys", async () => {
  const calls: string[] = [];
  const cache = createAsyncKeyedTtlCache(async key => {
    calls.push(key);
    return key;
  }, 60000, 1);

  await cache("first");
  await cache("second");
  await cache("first");
  assert.deepEqual(calls, ["first", "second", "first"]);
});

test("stale cache serves last successful value and suppresses retries after upstream failure", async () => {
  let calls = 0;
  const cache = createAsyncStaleTtlCache(async () => {
    calls += 1;
    if (calls === 1) return ["catalog snapshot"];
    throw Object.assign(new Error("rate limited"), { retryAfter: "60" });
  }, 0, { errorTtlMs: 60_000, maxStaleMs: 60_000 });
  assert.deepEqual(await cache(), ["catalog snapshot"]);
  assert.deepEqual(await cache(), ["catalog snapshot"]);
  assert.deepEqual(await cache(), ["catalog snapshot"]);
  assert.equal(calls, 2);
});

test("stale cache cools down after failure before the first successful load", async () => {
  let calls = 0;
  const failure = Object.assign(new Error("rate limited"), { retryAfter: "60" });
  const cache = createAsyncStaleTtlCache(async () => {
    calls += 1;
    throw failure;
  }, 60_000, { errorTtlMs: 60_000 });
  await assert.rejects(cache(), /rate limited/);
  await assert.rejects(cache(), /rate limited/);
  assert.equal(calls, 1);
});


test("stale cache treats Retry-After as a minimum and applies exponential backoff", async () => {
  const originalNow = Date.now;
  let now = 1_800_000_000_000;
  Date.now = () => now;
  let calls = 0;
  const cache = createAsyncStaleTtlCache(async () => {
    calls += 1;
    throw Object.assign(new Error("rate limited"), { retryAfter: "1" });
  }, 0, { errorTtlMs: 60_000, maxStaleMs: 60_000 });
  try {
    await assert.rejects(cache(), /rate limited/);
    assert.equal(calls, 1);

    // A provider Retry-After of one second must not defeat our 60s floor.
    now += 2_000;
    await assert.rejects(cache(), /rate limited/);
    assert.equal(calls, 1);

    // The first retry is allowed after 60 seconds.
    now += 58_000;
    await assert.rejects(cache(), /rate limited/);
    assert.equal(calls, 2);

    // The second consecutive failure doubles the local cooldown to 120s.
    now += 60_000;
    await assert.rejects(cache(), /rate limited/);
    assert.equal(calls, 2);

    now += 60_000;
    await assert.rejects(cache(), /rate limited/);
    assert.equal(calls, 3);
  } finally {
    Date.now = originalNow;
  }
});
