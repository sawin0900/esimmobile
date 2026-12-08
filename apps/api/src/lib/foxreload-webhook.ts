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


export type SanitizedFoxReloadCompletedEvent = {
  id: string;
  type: "order.completed";
  createdAt: Date;
  remoteOrderId: string;
  idempotencyKey: string | null;
  payload: {
    id: string;
    type: "order.completed";
    createdAt: string;
    data: {
      id: string;
      status: "completed";
      idempotencyKey: string | null;
    };
  };
};

/**
 * Keep only correlation metadata. FoxReload's order.completed data also
 * contains LPA activation codes, ICCIDs and fulfillment notes; those secrets
 * must not be copied into the general webhook-event JSON column.
 */
export function sanitizeFoxReloadCompletedEvent(input: unknown): SanitizedFoxReloadCompletedEvent | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const event = input as Record<string, unknown>;
  if (
    typeof event.id !== "string" ||
    event.id.length < 1 ||
    event.id.length > 200 ||
    event.type !== "order.completed" ||
    typeof event.createdAt !== "string"
  ) return null;

  const createdAt = new Date(event.createdAt);
  if (Number.isNaN(createdAt.getTime())) return null;

  if (!event.data || typeof event.data !== "object" || Array.isArray(event.data)) return null;
  const order = event.data as Record<string, unknown>;
  if (typeof order.id !== "string" || !order.id || order.status !== "completed") return null;
  const idempotencyKey = typeof order.idempotencyKey === "string" && order.idempotencyKey.length <= 128
    ? order.idempotencyKey
    : null;

  return {
    id: event.id,
    type: "order.completed",
    createdAt,
    remoteOrderId: order.id,
    idempotencyKey,
    payload: {
      id: event.id,
      type: "order.completed",
      createdAt: event.createdAt,
      data: { id: order.id, status: "completed", idempotencyKey },
    },
  };
}
