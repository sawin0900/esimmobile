import assert from "node:assert/strict";
import test from "node:test";
import { decryptEsimSecret, encryptEsimSecret, extractEsimDeliveries, type FoxReloadEsimOrder } from "../src/lib/esim-secrets";

const key = "a".repeat(64);

test("encrypts and decrypts eSIM activation payload with AES-256-GCM", () => {
  const payload = { activationCodes: ["LPA:1$example$secret"], iccid: "8901000000000000000" };
  const encrypted = encryptEsimSecret(payload, key);
  assert.notEqual(encrypted.ciphertext, JSON.stringify(payload));
  assert.deepEqual(decryptEsimSecret(encrypted, key), payload);
});

test("uses a fresh IV for each encryption", () => {
  const first = encryptEsimSecret({ code: "same" }, key);
  const second = encryptEsimSecret({ code: "same" }, key);
  assert.notEqual(first.iv, second.iv);
});

test("rejects tampered encrypted data", () => {
  const encrypted = encryptEsimSecret({ code: "secret" }, key);
  encrypted.ciphertext = Buffer.from("tampered").toString("base64");
  assert.throws(() => decryptEsimSecret(encrypted, key));
});

test("rejects missing or malformed encryption keys", () => {
  assert.throws(() => encryptEsimSecret({ code: "x" }, "short"), /32-byte hexadecimal/);
});

function completedOrder(overrides: Partial<FoxReloadEsimOrder["items"][number]> = {}): FoxReloadEsimOrder {
  return {
    id: "remote-order-1",
    idempotencyKey: "local-order-1",
    status: "completed",
    items: [{
      id: "remote-item-1",
      product: { id: "product-esim-1", deliveryType: "esim" },
      quantity: 1,
      externalData: ["LPA:1$server$token"],
      externalId: "8901000000000000000",
      fulfillmentStatus: "completed",
      error: null,
      ...overrides,
    }],
  };
}

test("extracts LPA activation data and ICCID only from completed eSIM lines", () => {
  assert.deepEqual(extractEsimDeliveries(completedOrder()), [{
    remoteItemId: "remote-item-1",
    productId: "product-esim-1",
    quantity: 1,
    activationCodes: ["LPA:1$server$token"],
    iccid: "8901000000000000000",
  }]);
});

test("rejects incomplete or malformed eSIM delivery data", () => {
  assert.throws(() => extractEsimDeliveries(completedOrder({ externalId: null })), /missing valid activation data/);
  assert.throws(() => extractEsimDeliveries(completedOrder({ externalData: [] })), /missing valid activation data/);
  assert.throws(() => extractEsimDeliveries(completedOrder({ fulfillmentStatus: "failed" })), /missing valid activation data/);
});

test("rejects non-completed supplier orders", () => {
  const order = completedOrder();
  order.status = "processing";
  assert.throws(() => extractEsimDeliveries(order), /not completed/);
});
