import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { verifyFoxReloadWebhookSignature } from "../src/lib/foxreload-webhook";

const secret = "test-webhook-secret";
const body = Buffer.from(JSON.stringify({ id: "evt-1", type: "order.completed", data: {} }));
const now = 1_800_000_000_000;
function header(timestamp = String(now / 1000), payload = body) {
  const signature = crypto.createHmac("sha256", secret).update(timestamp).update(".").update(payload).digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

test("accepts a valid FoxReload HMAC signature", () => {
  assert.deepEqual(verifyFoxReloadWebhookSignature(body, header(), secret, now), { valid: true });
});

test("rejects a missing signing secret", () => {
  assert.equal(verifyFoxReloadWebhookSignature(body, header(), "", now).reason, "missing_secret");
});

test("rejects missing and malformed signature headers", () => {
  assert.equal(verifyFoxReloadWebhookSignature(body, undefined, secret, now).reason, "invalid_header");
  assert.equal(verifyFoxReloadWebhookSignature(body, "t=nope,v1=bad", secret, now).reason, "invalid_header");
});

test("rejects signatures outside the five-minute tolerance", () => {
  const stale = String(now / 1000 - 301);
  assert.equal(verifyFoxReloadWebhookSignature(body, header(stale), secret, now).reason, "stale_timestamp");
});

test("rejects a changed request body", () => {
  const changed = Buffer.from(body.toString().replace("evt-1", "evt-2"));
  assert.equal(verifyFoxReloadWebhookSignature(changed, header(), secret, now).reason, "invalid_signature");
});

test("rejects an incorrect signature", () => {
  assert.equal(verifyFoxReloadWebhookSignature(body, `t=${now / 1000},v1=${"0".repeat(64)}`, secret, now).reason, "invalid_signature");
});
