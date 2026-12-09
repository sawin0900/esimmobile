import assert from "node:assert/strict";
import test from "node:test";
import { createAsyncKeyedTtlCache, createAsyncTtlCache } from "../src/lib/async-cache";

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
