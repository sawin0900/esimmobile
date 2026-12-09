import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { classifyPallyRefundReplay, confirmPallyRefundPostback, type PallyRefundWebhookDependencies } from "../src/lib/pally-refund-webhook";

const token = "test-pally-token";
function signed(overrides: Record<string, string> = {}) {
  const fields = { Id: "refund-1", Amount: "123.45", Currency: "RUB", Status: "SUCCESS",
    InvId: "order-1", BillId: "bill-1", PaymentId: "provider-payment-1", ...overrides };
  const SignatureValue = crypto.createHash("md5")
    .update(`${fields.Amount}:${fields.Currency}:${fields.BillId}:${fields.PaymentId}:${fields.Id}:${token}`)
    .digest("hex").toUpperCase();
  return { ...fields, SignatureValue };
}
function setup(overrides: Partial<PallyRefundWebhookDependencies> = {}) {
  const calls = { lookup: 0, remote: 0, update: 0 };
  const deps: PallyRefundWebhookDependencies = {
    apiToken: token,
    getPaymentByOrderId: async () => { calls.lookup++; return {
      id: "payment-1", orderId: "order-1", amount: "123.45", currency: "RUB", pallyBillId: "bill-1", status: "PAID",
    }; },
    getPaymentByBillId: async () => { calls.lookup++; return {
      id: "payment-1", orderId: "order-1", amount: "123.45", currency: "RUB", pallyBillId: "bill-1", status: "PAID",
    }; },
    getRefundStatus: async () => { calls.remote++; return {
      id: "refund-1", status: "SUCCESS", amount: "123.45", currency: "RUB",
      entity_type: "payment", entity_id: "provider-payment-1", success: true,
    }; },
    markRefund: async (_id, amount) => { calls.update++; return Number(amount) >= 123.45 ? "REFUNDED" : "REFUND_REVIEW"; },
    ...overrides,
  };
  return { deps, calls };
}

test("verifies and applies a full Pally refund only after remote status confirmation", async () => {
  const { deps, calls } = setup();
  assert.deepEqual(await confirmPallyRefundPostback(signed(), deps), { accepted: true, reason: "refunded" });
  assert.deepEqual(calls, { lookup: 1, remote: 1, update: 1 });
});

test("routes a confirmed partial refund to manual review", async () => {
  const { deps, calls } = setup({
    getPaymentByOrderId: async () => ({ id: "payment-1", orderId: "order-1", amount: "200.00", currency: "RUB", pallyBillId: "bill-1", status: "PAID" }),
    getRefundStatus: async () => ({ id: "refund-1", status: "SUCCESS", amount: "123.45", currency: "RUB", entity_type: "payment", entity_id: "provider-payment-1", success: true }),
    markRefund: async () => { calls.update++; return "REFUND_REVIEW"; },
  });
  assert.deepEqual(await confirmPallyRefundPostback(signed(), deps), { accepted: true, reason: "refund_review" });
  assert.equal(calls.update, 1);
});

test("rejects forged, malformed, mismatched and unconfirmed refund callbacks without state changes", async () => {
  const cases = [
    { fields: { ...signed(), SignatureValue: "0".repeat(32) }, reason: "invalid_signature" },
    { fields: signed({ Amount: "not-money" }), reason: "invalid_fields" },
    { fields: signed({ BillId: "other-bill" }), reason: "refund_payment_mismatch" },
  ];
  for (const item of cases) {
    const { deps, calls } = setup();
    assert.equal((await confirmPallyRefundPostback(item.fields, deps)).reason, item.reason);
    assert.equal(calls.update, 0);
  }
  const { deps, calls } = setup({ getRefundStatus: async () => ({ id: "refund-1", status: "PROCESS", amount: "123.45", currency: "RUB", entity_type: "payment", entity_id: "provider-payment-1", success: true }) });
  assert.deepEqual(await confirmPallyRefundPostback(signed(), deps), { accepted: false, reason: "remote_refund_not_confirmed" });
  assert.equal(calls.update, 0);
});

test("correlates a refund by BillId when optional InvId is omitted", async () => {
  const { deps, calls } = setup();
  const fields = signed();
  delete (fields as Partial<typeof fields>).InvId;
  assert.deepEqual(await confirmPallyRefundPostback(fields, deps), { accepted: true, reason: "refunded" });
  assert.deepEqual(calls, { lookup: 1, remote: 1, update: 1 });
});

test("acknowledges a signed failed refund without changing payment state", async () => {
  const { deps, calls } = setup();
  assert.deepEqual(await confirmPallyRefundPostback(signed({ Status: "FAIL" }), deps), { accepted: true, reason: "refund_failed" });
  assert.deepEqual(calls, { lookup: 0, remote: 0, update: 0 });
});

test("does not allow a refund larger than the original payment", async () => {
  const { deps, calls } = setup({ getRefundStatus: async () => ({ id: "refund-1", status: "SUCCESS", amount: "123.46", currency: "RUB", entity_type: "payment", entity_id: "provider-payment-1", success: true }) });
  assert.deepEqual(await confirmPallyRefundPostback(signed({ Amount: "123.46" }), deps), { accepted: false, reason: "refund_amount_exceeds_payment" });
  assert.equal(calls.update, 0);
});

test("acknowledges duplicate refund delivery after idempotent state handling", async () => {
  const { deps } = setup({ markRefund: async () => "ALREADY_PROCESSED" });
  assert.deepEqual(await confirmPallyRefundPostback(signed(), deps), { accepted: true, reason: "already_processed" });
});


test("fails closed for a distinct refund racing with an already-completed refund", () => {
  assert.equal(classifyPallyRefundReplay("REFUNDED", true), "ALREADY_PROCESSED");
  assert.equal(classifyPallyRefundReplay("REFUNDED", false), "REFUND_REVIEW");
  assert.equal(classifyPallyRefundReplay("REFUND_REVIEW", false), "REFUND_REVIEW");
  assert.equal(classifyPallyRefundReplay("PAID", false), null);
});
