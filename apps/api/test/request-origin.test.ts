import { test } from "node:test";
import assert from "node:assert/strict";
import { isAllowedRequestOrigin } from "../src/lib/request-origin";

test("allows the configured application origin", () => {
  assert.equal(isAllowedRequestOrigin("https://esimmobile.ru", "https://esimmobile.ru"), true);
});

test("rejects a different origin, even on a related hostname", () => {
  assert.equal(isAllowedRequestOrigin("https://evil.esimmobile.ru", "https://esimmobile.ru"), false);
  assert.equal(isAllowedRequestOrigin("https://esimmobile.ru.attacker.test", "https://esimmobile.ru"), false);
});

test("rejects opaque, malformed, and credential-bearing origins", () => {
  assert.equal(isAllowedRequestOrigin("null", "https://esimmobile.ru"), false);
  assert.equal(isAllowedRequestOrigin("not a url", "https://esimmobile.ru"), false);
  assert.equal(isAllowedRequestOrigin("https://user:pass@esimmobile.ru", "https://esimmobile.ru"), false);
});

test("allows an exact local development origin", () => {
  assert.equal(isAllowedRequestOrigin("http://localhost:3000", "http://localhost:3000"), true);
  assert.equal(isAllowedRequestOrigin("http://localhost:3001", "http://localhost:3000"), false);
});

test("uses the production application origin when APP_URL is absent", () => {
  assert.equal(isAllowedRequestOrigin("https://esimmobile.ru", undefined), true);
  assert.equal(isAllowedRequestOrigin("http://esimmobile.ru", undefined), false);
});
