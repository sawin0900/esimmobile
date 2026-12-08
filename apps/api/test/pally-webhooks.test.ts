import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import Fastify from "fastify";
import { pallyWebhookRoutes } from "../src/routes/pally-webhooks";

const TOKEN = "test-pally-secret-token";

function sign(source: string) {
  return crypto.createHash("md5").update(source).digest("hex").toUpperCase();
}

async function makeApp(store: { create: (event: any) => Promise<void> }) {
  const app = Fastify({ logger: false });
  await app.register(pallyWebhookRoutes, { store });
  await app.ready();
  return app;
}

function form(fields: Record<string, string>) {
  return new URLSearchParams(fields).toString();
}

test("accepts a correctly signed payment notification and persists it once", async () => {
  process.env.PALLY_API_KEY = TOKEN;
  const events: any[] = [];
  const app = await makeApp({ create: async (event) => { events.push(event); } });
  const fields = {
    InvId: "order-100",
    OutSum: "250.00",
    Commission: "5.00",
    TrsId: "bill-100",
    Status: "SUCCESS",
    CurrencyIn: "RUB",
  };
  fields["SignatureValue" as keyof typeof fields] = sign(`${fields.OutSum}:${fields.InvId}:${TOKEN}`);
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/pally/payment",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: form(fields),
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { ok: true, accepted: true });
    assert.equal(events.length, 1);
    assert.equal(events[0].kind, "payment");
    assert.equal(events[0].orderId, "order-100");
    assert.equal(events[0].providerId, "bill-100");
    assert.equal(events[0].status, "SUCCESS");
  } finally {
    await app.close();
  }
});

test("acknowledges duplicate webhook delivery without creating a second event", async () => {
  process.env.PALLY_API_KEY = TOKEN;
  const app = await makeApp({
    create: async () => { throw Object.assign(new Error("duplicate"), { code: "P2002" }); },
  });
  const fields = {
    InvId: "order-101",
    OutSum: "99.00",
    Commission: "0.00",
    TrsId: "bill-101",
    Status: "FAIL",
    CurrencyIn: "RUB",
  };
  const payload = form({
    ...fields,
    SignatureValue: sign(`${fields.OutSum}:${fields.InvId}:${TOKEN}`),
  });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/pally/payment",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload,
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { ok: true, duplicate: true });
  } finally {
    await app.close();
  }
});

test("rejects a payment notification with an invalid signature", async () => {
  process.env.PALLY_API_KEY = TOKEN;
  let stored = false;
  const app = await makeApp({ create: async () => { stored = true; } });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/pally/payment",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: form({
        InvId: "order-102",
        OutSum: "10.00",
        Commission: "0.00",
        TrsId: "bill-102",
        Status: "SUCCESS",
        CurrencyIn: "RUB",
        SignatureValue: "NOT_A_VALID_SIGNATURE",
      }),
    });
    assert.equal(response.statusCode, 401);
    assert.equal(stored, false);
  } finally {
    await app.close();
  }
});

test("rejects duplicate form keys instead of silently choosing one", async () => {
  process.env.PALLY_API_KEY = TOKEN;
  const app = await makeApp({ create: async () => assert.fail("must not persist") });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/pally/payment",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: "InvId=one&InvId=two",
    });
    assert.equal(response.statusCode, 400);
  } finally {
    await app.close();
  }
});

test("validates and stores refund and chargeback callbacks using their own signatures", async () => {
  process.env.PALLY_API_KEY = TOKEN;
  const events: any[] = [];
  const app = await makeApp({ create: async (event) => { events.push(event); } });
  const refund = {
    Id: "refund-1",
    Amount: "25.00",
    Currency: "RUB",
    Status: "SUCCESS",
    InvId: "order-103",
    BillId: "bill-103",
    PaymentId: "payment-103",
  };
  const refundPayload = form({
    ...refund,
    SignatureValue: sign(`${refund.Amount}:${refund.Currency}:${refund.BillId}:${refund.PaymentId}:${refund.Id}:${TOKEN}`),
  });
  const chargeback = {
    Id: "chargeback-1",
    Status: "SUCCESS",
    InvId: "order-104",
    BillId: "bill-104",
    PaymentId: "payment-104",
  };
  const chargebackPayload = form({
    ...chargeback,
    SignatureValue: sign(`${chargeback.BillId}:${chargeback.PaymentId}:${chargeback.Id}:${TOKEN}`),
  });
  try {
    const refundResponse = await app.inject({
      method: "POST",
      url: "/api/webhooks/pally/refund",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: refundPayload,
    });
    const chargebackResponse = await app.inject({
      method: "POST",
      url: "/api/webhooks/pally/chargeback",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: chargebackPayload,
    });
    assert.equal(refundResponse.statusCode, 200);
    assert.equal(chargebackResponse.statusCode, 200);
    assert.deepEqual(events.map((event) => event.kind), ["refund", "chargeback"]);
    assert.equal(events[0].providerId, "refund-1");
    assert.equal(events[1].providerId, "chargeback-1");
  } finally {
    await app.close();
  }
});

test("does not acknowledge callbacks if durable persistence fails", async () => {
  process.env.PALLY_API_KEY = TOKEN;
  const app = await makeApp({ create: async () => { throw new Error("database unavailable"); } });
  const fields = {
    InvId: "order-105",
    OutSum: "15.00",
    Commission: "0.00",
    TrsId: "bill-105",
    Status: "SUCCESS",
    CurrencyIn: "RUB",
  };
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/webhooks/pally/payment",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: form({
        ...fields,
        SignatureValue: sign(`${fields.OutSum}:${fields.InvId}:${TOKEN}`),
      }),
    });
    assert.equal(response.statusCode, 503);
  } finally {
    await app.close();
  }
});
