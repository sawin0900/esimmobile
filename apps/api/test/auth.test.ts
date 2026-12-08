import { test } from "node:test";
import assert from "node:assert/strict";
import { randomToken, hashToken, rateLimit } from "../src/lib/auth";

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

test("rateLimit enforces the configured request limit", () => {
  const key = `auth-test-${randomToken()}`;

  assert.equal(rateLimit(key, 2, 60000), true);
  assert.equal(rateLimit(key, 2, 60000), true);
  assert.equal(rateLimit(key, 2, 60000), false);
});

test("rateLimit keeps separate counters for different keys", () => {
  const first = `auth-test-${randomToken()}`;
  const second = `auth-test-${randomToken()}`;

  assert.equal(rateLimit(first, 1, 60000), true);
  assert.equal(rateLimit(first, 1, 60000), false);
  assert.equal(rateLimit(second, 1, 60000), true);
});
