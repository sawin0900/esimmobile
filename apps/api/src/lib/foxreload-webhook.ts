import crypto from "node:crypto";

export type WebhookVerification = {
  valid: boolean;
  reason?: "missing_secret" | "invalid_header" | "invalid_timestamp" | "stale_timestamp" | "invalid_signature";
};

export function verifyFoxReloadWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string,
  nowMs = Date.now(),
): WebhookVerification {
  if (!secret) return { valid: false, reason: "missing_secret" };
  if (!signatureHeader) return { valid: false, reason: "invalid_header" };

  const fields = Object.fromEntries(
    signatureHeader.split(",").map((part) => {
      const index = part.indexOf("=");
      return index < 0 ? [part.trim(), ""] : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
    }),
  );
  const timestamp = fields.t;
  const supplied = fields.v1;
  if (!timestamp || !/^\d{1,12}$/.test(timestamp) || !supplied || !/^[a-f0-9]{64}$/i.test(supplied)) {
    return { valid: false, reason: "invalid_header" };
  }

  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds)) return { valid: false, reason: "invalid_timestamp" };
  if (Math.abs(Math.floor(nowMs / 1000) - timestampSeconds) > 300) {
    return { valid: false, reason: "stale_timestamp" };
  }

  const expected = crypto.createHmac("sha256", secret).update(timestamp).update(".").update(rawBody).digest();
  const actual = Buffer.from(supplied, "hex");
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    return { valid: false, reason: "invalid_signature" };
  }
  return { valid: true };
}
