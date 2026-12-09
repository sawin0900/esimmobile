import assert from "node:assert/strict";
import test from "node:test";
import { API_LOG_REDACT_PATHS, createApiLoggerOptions } from "../src/lib/logger";

test("API logger redacts authentication, cookie, API-key, and webhook-signature headers", () => {
  const options = createApiLoggerOptions();
  assert.notEqual(options, false);
  if (options === false) throw new Error("Logger should be enabled by default");
  assert.deepEqual(options.redact.paths, [
    "req.headers.authorization",
    "req.headers.proxy-authorization",
    "req.headers.cookie",
    "req.headers['x-api-key']",
    "req.headers['x-api-token']",
    "req.headers['x-webhook-signature']",
    "req.headers['x-api-sha256-signature']",
    "res.headers['set-cookie']",
  ]);
  assert.equal(options.redact.censor, "[REDACTED]");
  assert.equal(API_LOG_REDACT_PATHS.length, 8);
});

test("API logger can be disabled explicitly for tests", () => {
  assert.equal(createApiLoggerOptions(false), false);
});
