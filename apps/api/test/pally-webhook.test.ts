import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { confirmPallyPostback, type PallyWebhookDependencies } from "../src/lib/pally-webhook";

const token = "test-pally-token";
function signed(fields: Record<string, string>) {
  const SignatureValue = crypto.createHash("md5")
    .update(`${fields.OutSum}:${fields.InvId}:${token}`)
    .digest("hex").toUpperCase();
  return { ...fields, SignatureValue };
}

function dependencies(overrides: Partial<PallyWebhookDependencies> = {}) {
  const calls = { lookup: 0, status: 0, paid: 0 };
  const deps: PallyWebhookDependencies = {
    apiToken: token,
    getPaymentByOrderId: async () => {
      calls.lookup += 1;
      return {
        id: "payment-1",
        orderId: "order-1",
        amount: "123.45",
        currency: "RUB",
        pallyBillId: "bill-1",
        status: "PENDING",
        pallyTransactionId: null,
      };
    },
    getPaymentStatus: async () => {
      calls.status += 1;
      return { status: "SUCCESS", order_id: "order-1", amount: "123.45", currency_in: "RUB" };
    },
    markPaid: async () => { calls.paid += 1; },
    ...overrides,
  };
  return { deps, calls };
}

test("confirms successful Pally postback against the remote bill before marking paid", async () => {
  const { deps, calls } = dependencies();
  const result = await confirmPallyPostback(signed({
    OutSum: "123.45", InvId: "order-1", Status: "SUCCESS", TrsId: "transaction-1", CurrencyIn: "RUB",
  }), deps);

  assert.deepEqual(result, { accepted: true, reason: "paid" });
  assert.deepEqual(calls, { lookup: 1, status: 1, paid: 1 });
});

test("rejects invalid signatures without querying or updating payment", async () => {
  const { deps, calls } = dependencies();
  const result = await confirmPallyPostback({
    OutSum: "123.45", InvId: "order-1", Status: "SUCCESS", TrsId: "transaction-1",
    CurrencyIn: "RUB", SignatureValue: "0".repeat(32),
  }, deps);

  assert.deepEqual(result, { accepted: false, reason: "invalid_signature" });
  assert.deepEqual(calls, { lookup: 0, status: 0, paid: 0 });
});

test("does not mark paid when callback amount or currency differs from the stored payment", async () => {
  const { deps, calls } = dependencies();
  const result = await confirmPallyPostback(signed({
    OutSum: "123.46", InvId: "order-1", Status: "SUCCESS", TrsId: "transaction-1", CurrencyIn: "RUB",
  }), deps);

  assert.deepEqual(result, { accepted: false, reason: "callback_amount_or_currency_mismatch" });
  assert.deepEqual(calls, { lookup: 1, status: 0, paid: 0 });
});

test("does not mark paid unless Pally API independently confirms matching SUCCESS", async () => {
  const { deps, calls } = dependencies({
    getPaymentStatus: async () => {
      calls.status += 1;
      return { status: "PROCESS", order_id: "order-1", amount: "123.45", currency_in: "RUB" };
    },
  });
  const result = await confirmPallyPostback(signed({
    OutSum: "123.45", InvId: "order-1", Status: "SUCCESS", TrsId: "transaction-1", CurrencyIn: "RUB",
  }), deps);

  assert.deepEqual(result, { accepted: false, reason: "remote_payment_not_confirmed" });
  assert.deepEqual(calls, { lookup: 1, status: 1, paid: 0 });
});

test("acknowledges a signed non-success callback without checking or changing payment", async () => {
  const { deps, calls } = dependencies();
  const result = await confirmPallyPostback(signed({
    OutSum: "123.45", InvId: "order-1", Status: "FAIL",
  }), deps);

  assert.deepEqual(result, { accepted: true, reason: "non_success_status" });
  assert.deepEqual(calls, { lookup: 0, status: 0, paid: 0 });
});


test("does not reopen terminal Pally payment states after a delayed success callback", async () => {
  for (const status of ["REFUNDED", "REFUND_REVIEW", "FAILED", "EXPIRED", "CANCELLED"]) {
    const { deps, calls } = dependencies({
      getPaymentByOrderId: async () => {
        calls.lookup += 1;
        return {
          id: "payment-1",
          orderId: "order-1",
          amount: "123.45",
          currency: "RUB",
          pallyBillId: "bill-1",
          status,
          pallyTransactionId: null,
        };
      },
    });
    const result = await confirmPallyPostback(signed({
      OutSum: "123.45", InvId: "order-1", Status: "SUCCESS", TrsId: "late-transaction", CurrencyIn: "RUB",
    }), deps);
    assert.deepEqual(result, { accepted: false, reason: "payment_state_not_payable" }, status);
    assert.deepEqual(calls, { lookup: 1, status: 0, paid: 0 }, status);
  }
});
