import crypto from "node:crypto";

export type EncryptedSecret = {
  ciphertext: string;
  iv: string;
  authTag: string;
};

function getKey(raw = process.env.ESIM_ENCRYPTION_KEY || ""): Buffer {
  if (!/^[a-f0-9]{64}$/i.test(raw)) {
    throw new Error("ESIM_ENCRYPTION_KEY must be a 32-byte hexadecimal key");
  }
  return Buffer.from(raw, "hex");
}

/** AES-256-GCM authenticated encryption for LPA codes and ICCIDs. */
export function encryptEsimSecret(value: unknown, keyHex?: string): EncryptedSecret {
  const key = getKey(keyHex);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(value), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return {
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
  };
}

export function decryptEsimSecret<T = unknown>(encrypted: EncryptedSecret, keyHex?: string): T {
  const key = getKey(keyHex);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(encrypted.iv, "base64"));
  decipher.setAuthTag(Buffer.from(encrypted.authTag, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, "base64")),
    decipher.final(),
  ]);
  return JSON.parse(plaintext.toString("utf8")) as T;
}

export type FoxReloadEsimOrder = {
  id: string;
  idempotencyKey: string | null;
  status: string;
  items: Array<{
    id: string;
    product: { id: string; deliveryType: string };
    quantity: number;
    externalData: string[];
    externalId: string | null;
    fulfillmentStatus: string;
    error: string | null;
  }>;
};

export type EsimDelivery = {
  remoteItemId: string;
  productId: string;
  quantity: number;
  activationCodes: string[];
  iccid: string;
};

/**
 * Accept only completed eSIM order lines. The API defines externalData as
 * delivered LPA activation data and externalId as the eSIM profile ICCID.
 */
export function extractEsimDeliveries(order: FoxReloadEsimOrder): EsimDelivery[] {
  if (!order || order.status !== "completed" || !Array.isArray(order.items)) {
    throw new Error("FoxReload order is not completed");
  }
  const lines = order.items.filter(item => item?.product?.deliveryType === "esim");
  if (lines.length === 0) throw new Error("Completed order contains no eSIM lines");
  return lines.map(item => {
    if (
      typeof item.id !== "string" || !item.id ||
      typeof item.product.id !== "string" || !item.product.id ||
      !Number.isInteger(item.quantity) || item.quantity < 1 ||
      item.fulfillmentStatus !== "completed" ||
      !Array.isArray(item.externalData) || item.externalData.length < 1 ||
      item.externalData.some(code => typeof code !== "string" || code.trim().length === 0) ||
      typeof item.externalId !== "string" || item.externalId.trim().length === 0
    ) {
      throw new Error("Completed eSIM line is missing valid activation data");
    }
    return {
      remoteItemId: item.id,
      productId: item.product.id,
      quantity: item.quantity,
      activationCodes: item.externalData,
      iccid: item.externalId,
    };
  });
}
