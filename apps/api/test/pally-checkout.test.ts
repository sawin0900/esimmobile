import assert from "node:assert/strict";
import test from "node:test";
import { createCheckout, type CheckoutDependencies } from "../src/lib/pally-checkout";

const product = {
  id: "esim-turkey-5gb",
  name: "Turkey 5 GB / 7 days",
  price: "349.00",
  currency: "RUB",
  quantity: 10,
  deliveryType: "esim",
  attributes: { internet_gb: 5, package_period_days: 7 },
};

function setup(overrides: Partial<CheckoutDependencies> = {}) {
  const calls = { product: 0, order: 0, bill: 0, save: 0, failed: 0 };
  let pendingInput: Record<string, unknown> | null = null;
  const deps: CheckoutDependencies = {
    isEnabled: () => true,
    isPallyConfigured: () => true,
    getProduct: async () => { calls.product += 1; return product; },
    createPendingOrder: async (input) => {
      pendingInput = input;
      calls.order += 1;
      return { orderId: "order-1", paymentId: "payment-1", amount: "402.00", existing: false, paymentUrl: null, paymentStatus: "CREATING" };
    },
    createBill: async () => {
      calls.bill += 1;
      return { success: true, bill_id: "bill-1", link_page_url: "https://pay.example/bill-1" };
    },
    saveBill: async () => { calls.save += 1; },
    markBillCreationFailed: async () => { calls.failed += 1; },
    ...overrides,
  };
  return { deps, calls, getPendingInput: () => pendingInput };
}

const input = {
  userId: "user-1",
  productId: "esim-turkey-5gb",
  paymentMethod: "SBP" as const,
  requestKey: "checkout-request-123",
};

test("creates a Pally bill from the server product price, not a client-supplied amount", async () => {
  const setupResult = setup();
  const { deps, calls } = setupResult;
  const result = await createCheckout(input, deps);
  assert.deepEqual(result, {
    orderId: "order-1",
    paymentUrl: "https://pay.example/bill-1",
    amount: "402.00",
    currency: "RUB",
    reused: false,
  });
  assert.equal(calls.bill, 1);
  assert.equal(calls.save, 1);
  assert.equal(calls.order, 1);
  assert.equal(setupResult.getPendingInput()?.supplierCost, "349.00");
  assert.equal(setupResult.getPendingInput()?.markupPercent, "15.00");
  assert.equal(calls.failed, 0);
});

test("rejects checkout when disabled or Pally is not configured before reading the catalogue", async () => {
  const disabled = setup({ isEnabled: () => false });
  await assert.rejects(() => createCheckout(input, disabled.deps), /disabled/);
  assert.equal(disabled.calls.product, 0);

  const unconfigured = setup({ isPallyConfigured: () => false });
  await assert.rejects(() => createCheckout(input, unconfigured.deps), /not configured/);
  assert.equal(unconfigured.calls.product, 0);
});

test("rejects non-eSIM, invalid, or non-RUB products before creating a local order", async () => {
  for (const badProduct of [
    { ...product, deliveryType: "voucher" },
    { ...product, price: "0" },
    { ...product, currency: "USD" },
  ]) {
    const { deps, calls } = setup({ getProduct: async () => badProduct });
    await assert.rejects(() => createCheckout(input, deps));
    assert.equal(calls.order, 0);
    assert.equal(calls.bill, 0);
  }
});

test("reuses an existing bill URL and never creates a second Pally bill", async () => {
  const { deps, calls } = setup({
    createPendingOrder: async () => ({
      orderId: "order-existing",
      paymentId: "payment-existing",
      amount: "389.00",
      existing: true,
      paymentUrl: "https://pay.example/already-created",
      paymentStatus: "PENDING",
    }),
  });
  const result = await createCheckout(input, deps);
  assert.equal(result.reused, true);
  assert.equal(result.paymentUrl, "https://pay.example/already-created");
  assert.equal(result.amount, "389.00");
  assert.equal(calls.bill, 0);
});

test("does not blindly retry a bill whose previous creation result is unknown", async () => {
  const { deps, calls } = setup({
    createPendingOrder: async () => ({
      orderId: "order-existing",
      paymentId: "payment-existing",
      amount: "402.00",
      existing: true,
      paymentUrl: null,
      paymentStatus: "BILL_CREATE_UNKNOWN",
    }),
  });
  await assert.rejects(() => createCheckout(input, deps), /being reconciled/);
  assert.equal(calls.bill, 0);
});

test("keeps an audit trail and marks the bill outcome unknown when Pally creation fails", async () => {
  const { deps, calls } = setup({
    createBill: async () => { throw new Error("network timeout"); },
  });
  await assert.rejects(() => createCheckout(input, deps), /network timeout/);
  assert.equal(calls.failed, 1);
});
