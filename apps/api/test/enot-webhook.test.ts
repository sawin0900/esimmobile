import assert from "node:assert/strict";
import test from "node:test";
import { confirmEnotWebhook, type EnotWebhookDependencies } from "../src/lib/enot-webhook";

const payload = {
  invoice_id: "invoice-1",
  order_id: "order-1",
  status: "success",
  amount: "100.00",
  currency: "RUB",
  credited: "95.50",
  pay_time: "2026-12-10 10:00:00",
  type: 1,
  code: 1,
};
function setup(overrides: Partial<EnotWebhookDependencies> = {}) {
  const calls = { lookup: 0, paid: 0, failed: 0, refund: 0 };
  const deps: EnotWebhookDependencies = {
    verifySignature: () => true,
    getPaymentByOrderId: async () => {
      calls.lookup += 1;
      return { id: "payment-1", orderId: "order-1", provider: "ENOT", amount: "100.00", currency: "RUB", invoiceId: "invoice-1", status: "PENDING" };
    },
    markPaid: async () => { calls.paid += 1; },
    markFailed: async () => { calls.failed += 1; },
    markRefund: async () => { calls.refund += 1; return "REFUNDED"; },
    ...overrides,
  };
  return { deps, calls };
}

test("confirms a signed successful payment matching the local invoice and amount", async () => {
  const { deps, calls } = setup();
  const result = await confirmEnotWebhook(payload, "valid-signature", deps);
  assert.deepEqual(result, { accepted: true, reason: "paid" });
  assert.deepEqual(calls, { lookup: 1, paid: 1, failed: 0, refund: 0 });
});

test("rejects invalid signatures before looking up or changing a payment", async () => {
  const { deps, calls } = setup({ verifySignature: () => false });
  const result = await confirmEnotWebhook(payload, "bad", deps);
  assert.deepEqual(result, { accepted: false, reason: "invalid_signature" });
  assert.deepEqual(calls, { lookup: 0, paid: 0, failed: 0, refund: 0 });
});

test("rejects unknown invoice, amount mismatch, or currency mismatch", async () => {
  const missing = setup({ getPaymentByOrderId: async () => null });
  assert.equal((await confirmEnotWebhook(payload, "valid", missing.deps)).reason, "payment_not_found_or_invoice_mismatch");
  const amountMismatch = setup();
  assert.equal((await confirmEnotWebhook({ ...payload, amount: "100.01" }, "valid", amountMismatch.deps)).reason, "amount_or_currency_mismatch");
  const currencyMismatch = setup();
  assert.equal((await confirmEnotWebhook({ ...payload, currency: "USD" }, "valid", currencyMismatch.deps)).reason, "amount_or_currency_mismatch");
});

test("acknowledges an already-paid matching invoice and invokes the safe legacy queue repair", async () => {
  const { deps, calls } = setup({
    getPaymentByOrderId: async () => ({ id: "payment-1", orderId: "order-1", provider: "ENOT", amount: "100.00", currency: "RUB", invoiceId: "invoice-1", status: "PAID" }),
  });
  const result = await confirmEnotWebhook(payload, "valid", deps);
  assert.deepEqual(result, { accepted: true, reason: "already_processed" });
  assert.equal(calls.paid, 1);
});

test("does not reopen refunded or failed payments when delayed success callbacks arrive", async () => {
  const refunded = setup({
    getPaymentByOrderId: async () => ({ id: "payment-1", orderId: "order-1", provider: "ENOT", amount: "100.00", currency: "RUB", invoiceId: "invoice-1", status: "REFUNDED" }),
  });
  const result = await confirmEnotWebhook(payload, "valid", refunded.deps);
  assert.deepEqual(result, { accepted: false, reason: "payment_state_not_payable" });
  assert.equal(refunded.calls.paid, 0);
});

test("records expiry and failure only for the documented payment event type and code", async () => {
  const expired = setup();
  assert.deepEqual(await confirmEnotWebhook({ ...payload, status: "expired", type: 1, code: 31 }, "valid", expired.deps), { accepted: true, reason: "expired" });
  assert.equal(expired.calls.failed, 1);
  const unsupported = setup();
  assert.equal((await confirmEnotWebhook({ ...payload, status: "expired", type: 1, code: 20 }, "valid", unsupported.deps)).accepted, false);
  assert.equal(unsupported.calls.failed, 0);
  const failed = setup();
  assert.deepEqual(await confirmEnotWebhook({ ...payload, status: "fail", type: 1, code: 32 }, "valid", failed.deps), { accepted: true, reason: "failed" });
  assert.equal(failed.calls.failed, 1);
});

test("handles successful refunds as a separate event type", async () => {
  const { deps, calls } = setup({
    getPaymentByOrderId: async () => ({ id: "payment-1", orderId: "order-1", provider: "ENOT", amount: "100.00", currency: "RUB", invoiceId: "invoice-1", status: "PAID" }),
  });
  const result = await confirmEnotWebhook({ ...payload, status: "refund", type: 2, code: 20, refund_amount: "100.00" }, "valid", deps);
  assert.deepEqual(result, { accepted: true, reason: "refund_received" });
  assert.equal(calls.paid, 0);
  assert.equal(calls.refund, 1);
});

test("does not apply delayed failure or expiry callbacks to terminal payment states", async () => {
  for (const status of ["PAID", "REFUNDED", "REFUND_REVIEW", "FAILED", "EXPIRED"]) {
    const { deps, calls } = setup({
      getPaymentByOrderId: async () => ({
        id: "payment-1",
        orderId: "order-1",
        provider: "ENOT",
        amount: "100.00",
        currency: "RUB",
        invoiceId: "invoice-1",
        status,
      }),
    });

    const result = await confirmEnotWebhook(
      { ...payload, status: "expired", type: 1, code: 31 },
      "valid-signature",
      deps,
    );

    assert.deepEqual(result, { accepted: true, reason: "expired" }, status);
    assert.equal(calls.failed, 0, status);
    assert.equal(calls.paid, 0, status);
    assert.equal(calls.refund, 0, status);
  }
});


test("acknowledges refund review when a refund is partial or delivery already occurred", async () => {
  const { deps, calls } = setup({
    getPaymentByOrderId: async () => ({ id: "payment-1", orderId: "order-1", provider: "ENOT", amount: "100.00", currency: "RUB", invoiceId: "invoice-1", status: "PAID" }),
    markRefund: async () => { calls.refund += 1; return "REFUND_REVIEW"; },
  });
  const result = await confirmEnotWebhook({ ...payload, status: "refund", type: 2, code: 20, refund_amount: "50.00" }, "valid", deps);
  assert.deepEqual(result, { accepted: true, reason: "refund_review" });
  assert.equal(calls.refund, 1);
});

test("replays of an already-reviewed ENOT refund remain idempotent", async () => {
  const { deps, calls } = setup({
    getPaymentByOrderId: async () => ({ id: "payment-1", orderId: "order-1", provider: "ENOT", amount: "100.00", currency: "RUB", invoiceId: "invoice-1", status: "REFUND_REVIEW" }),
    markRefund: async () => { calls.refund += 1; return "REFUND_REVIEW"; },
  });
  const result = await confirmEnotWebhook({ ...payload, status: "refund", type: 2, code: 20, refund_amount: "50.00" }, "valid", deps);
  assert.deepEqual(result, { accepted: true, reason: "refund_review" });
  assert.equal(calls.refund, 1);
});
