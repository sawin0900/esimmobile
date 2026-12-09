import assert from "node:assert/strict";
import test from "node:test";
import { createEnotCheckout, type EnotCheckoutDependencies } from "../src/lib/enot-checkout";

const product = {
  id: "esim-turkey-5gb",
  name: "Turkey 5 GB / 7 days",
  price: "349.00",
  currency: "RUB",
  quantity: 10,
  deliveryType: "esim",
  attributes: { internet_gb: 5, package_period_days: 7 },
};
const input = { userId: "user-1", productId: product.id, service: "sbp", requestKey: "checkout-request-123" };

function setup(overrides: Partial<EnotCheckoutDependencies> = {}) {
  const calls = { product: 0, order: 0, invoice: 0, save: 0, unknown: 0 };
  const deps: EnotCheckoutDependencies = {
    isEnabled: () => true,
    isConfigured: () => true,
    getProduct: async () => { calls.product += 1; return product; },
    getEnabledServices: async () => ["sbp", "card"],
    getPaymentTariffs: async () => [{ service: "sbp", currency: "RUB", status: "enabled", min_sum: 10, max_sum: 50000 }],
    createPendingOrder: async () => {
      calls.order += 1;
      return { orderId: "order-1", paymentId: "payment-1", amount: "402.00", existing: false, paymentUrl: null, paymentStatus: "CREATING" };
    },
    createInvoice: async () => {
      calls.invoice += 1;
      return { invoiceId: "invoice-1", paymentUrl: "https://pay.enot.io/invoice-1" };
    },
    saveInvoice: async () => { calls.save += 1; },
    markInvoiceCreationUnknown: async () => { calls.unknown += 1; },
    ...overrides,
  };
  return { deps, calls };
}

test("creates an ENOT invoice using the selected admin-enabled service", async () => {
  const { deps, calls } = setup();
  const result = await createEnotCheckout(input, deps);
  assert.deepEqual(result, {
    orderId: "order-1",
    paymentUrl: "https://pay.enot.io/invoice-1",
    amount: "402.00",
    currency: "RUB",
    service: "sbp",
    reused: false,
  });
  assert.equal(calls.invoice, 1);
  assert.equal(calls.save, 1);
  assert.equal(calls.order, 1);
  assert.equal(calls.unknown, 0);
});

test("does not start checkout when feature flag or ENOT credentials are missing", async () => {
  const disabled = setup({ isEnabled: () => false });
  await assert.rejects(() => createEnotCheckout(input, disabled.deps), /disabled/);
  assert.equal(disabled.calls.product, 0);
  const unconfigured = setup({ isConfigured: () => false });
  await assert.rejects(() => createEnotCheckout(input, unconfigured.deps), /not configured/);
  assert.equal(unconfigured.calls.product, 0);
});

test("rejects a service not enabled by admin or not active in ENOT tariffs", async () => {
  const adminDisabled = setup({ getEnabledServices: async () => ["card"] });
  await assert.rejects(() => createEnotCheckout(input, adminDisabled.deps), /not enabled by the administrator/);
  assert.equal(adminDisabled.calls.invoice, 0);
  const supplierDisabled = setup({ getPaymentTariffs: async () => [{ service: "sbp", currency: "RUB", status: "disabled" }] });
  await assert.rejects(() => createEnotCheckout(input, supplierDisabled.deps), /not currently available/);
  assert.equal(supplierDisabled.calls.invoice, 0);
});

test("reuses an existing ENOT invoice URL and does not create another invoice", async () => {
  const { deps, calls } = setup({
    createPendingOrder: async () => ({
      orderId: "order-existing", paymentId: "payment-existing", amount: "389.00",
      existing: true, paymentUrl: "https://pay.enot.io/existing", paymentStatus: "PENDING",
    }),
  });
  const result = await createEnotCheckout(input, deps);
  assert.equal(result.reused, true);
  assert.equal(result.paymentUrl, "https://pay.enot.io/existing");
  assert.equal(calls.invoice, 0);
});

test("does not blindly retry when previous invoice creation result is unknown", async () => {
  const { deps, calls } = setup({
    createPendingOrder: async () => ({
      orderId: "order-existing", paymentId: "payment-existing", amount: "402.00",
      existing: true, paymentUrl: null, paymentStatus: "BILL_CREATE_UNKNOWN",
    }),
  });
  await assert.rejects(() => createEnotCheckout(input, deps), /being reconciled/);
  assert.equal(calls.invoice, 0);
});

test("keeps a reviewable payment record when invoice creation fails", async () => {
  const { deps, calls } = setup({ createInvoice: async () => { throw new Error("network timeout"); } });
  await assert.rejects(() => createEnotCheckout(input, deps), /network timeout/);
  assert.equal(calls.unknown, 1);
});
