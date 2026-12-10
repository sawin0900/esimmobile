import assert from "node:assert/strict";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";
import { adminRoutes } from "../src/routes/admin";
import { adminCommerceRoutes } from "../src/routes/admin-commerce";
import { adminEnotRoutes } from "../src/routes/admin-enot";
import { adminPaymentProviderRoutes } from "../src/routes/admin-payment-providers";
import { adminReconciliationRoutes, adminReconciliationReviewRoutes } from "../src/routes/admin-reconciliation";
import { adminUserRoutes } from "../src/routes/admin-users";
import { hashToken, prisma, randomToken } from "../src/lib/auth";
import type { RateLimitStore } from "../src/lib/rate-limit";

const services: CatalogServices = {
  isConfigured: () => false,
  getCategories: async () => [],
  searchProducts: async () => [],
  getProduct: async () => null,
  getAllEsimProducts: async () => ({ items: [] }),
};

function registerAllAdminRoutes(app: ReturnType<typeof createApp>) {
  app.register(adminRoutes);
  app.register(adminCommerceRoutes);
  app.register(adminEnotRoutes);
  app.register(adminPaymentProviderRoutes);
  app.register(adminReconciliationRoutes);
  app.register(adminReconciliationReviewRoutes);
  app.register(adminUserRoutes);
}

test("support ticket limiter fails closed when its injected store fails", async () => {
  const app = createApp(services, { logger: false });
  const failingStore: RateLimitStore = {
    consume: async () => { throw new Error("storage unavailable"); },
  };
  app.register(adminCommerceRoutes, { rateLimitStore: failingStore });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/support/tickets",
      payload: { email: "customer@example.com", subject: "Need help", message: "Please help with my order." },
    });
    assert.equal(response.statusCode, 503);
    assert.deepEqual(response.json(), { error: "Сервис временно недоступен" });
  } finally {
    await app.close();
  }
});

const adminRequests = [
  { method: "GET", url: "/api/admin/me" },
  { method: "GET", url: "/api/admin/overview" },
  { method: "GET", url: "/api/admin/orders" },
  { method: "GET", url: "/api/admin/payments" },
  { method: "GET", url: "/api/admin/users" },
  { method: "GET", url: "/api/admin/users/test" },
  { method: "GET", url: "/api/admin/esims" },
  { method: "GET", url: "/api/admin/webhooks/enot" },
  { method: "GET", url: "/api/admin/webhooks/foxreload" },
  { method: "GET", url: "/api/admin/webhooks/pally" },
  { method: "GET", url: "/api/admin/integrations/database-check" },
  { method: "GET", url: "/api/admin/integrations/foxreload-check" },
  { method: "GET", url: "/api/admin/payments/test/pally-status" },
  { method: "GET", url: "/api/admin/orders/test/foxreload-status" },
  { method: "GET", url: "/api/admin/finance" },
  { method: "GET", url: "/api/admin/audit-log" },
  { method: "GET", url: "/api/admin/catalog/pricing-drafts" },
  { method: "GET", url: "/api/admin/catalog" },
  { method: "PUT", url: "/api/admin/catalog/test-product/pricing-draft", payload: { productName: "Test", supplierPrice: 10, markupPercent: 20 } },
  { method: "GET", url: "/api/admin/support/tickets" },
  { method: "PATCH", url: "/api/admin/support/tickets/test", payload: { status: "RESOLVED" } },
  { method: "GET", url: "/api/admin/promos" },
  { method: "POST", url: "/api/admin/promos", payload: { code: "TEST10", discountType: "PERCENT", discountValue: 10 } },
  { method: "PATCH", url: "/api/admin/promos/test", payload: { status: "PAUSED" } },
  { method: "GET", url: "/api/admin/reconciliation" },
  { method: "GET", url: "/api/admin/reconciliation/reviews?sourceKind=FULFILLMENT&sourceId=test" },
  { method: "POST", url: "/api/admin/reconciliation/reviews", payload: { sourceKind: "FULFILLMENT", sourceId: "test", decision: "NO_ACTION", notes: "Reviewed manually", confirmation: "CONFIRM REVIEW" } },
  { method: "GET", url: "/api/admin/payment-providers" },
  { method: "PUT", url: "/api/admin/payment-providers", payload: { provider: "PALLY", enabled: false } },
  { method: "GET", url: "/api/admin/enot/payment-methods" },
  { method: "PUT", url: "/api/admin/enot/payment-methods", payload: { enabledServices: [] } },
  { method: "PATCH", url: "/api/admin/users/test/status", payload: { blocked: true, reason: "Security test" } },
];

test("every registered admin route rejects anonymous and authenticated non-admin requests", async () => {
  const previousAdminEmails = process.env.ADMIN_EMAILS;
  const suffix = randomToken().slice(0, 12);
  const customerEmail = `route-boundary-customer-${suffix}@example.com`;
  const customerToken = randomToken();
  const expiresAt = new Date(Date.now() + 60_000);
  let customerId: string | undefined;
  process.env.ADMIN_EMAILS = `allowlisted-admin-${suffix}@example.com`;

  const app = createApp(services, { logger: false });
  registerAllAdminRoutes(app);

  try {
    const customer = await prisma.user.create({
      data: { email: customerEmail, name: "Customer", passwordHash: "test-password-hash" },
    });
    customerId = customer.id;
    await prisma.session.create({
      data: { token: hashToken(customerToken), userId: customer.id, expiresAt },
    });

    for (const request of adminRequests) {
      const anonymous = await app.inject(request as any);
      assert.equal(anonymous.statusCode, 401, `anonymous ${request.method} ${request.url}`);

      const customerResponse = await app.inject({
        ...request,
        headers: { cookie: `esim_session=${customerToken}` },
      } as any);
      assert.equal(customerResponse.statusCode, 403, `customer ${request.method} ${request.url}`);
    }
  } finally {
    await app.close();
    if (customerId) {
      await prisma.session.deleteMany({ where: { userId: customerId } });
      await prisma.user.deleteMany({ where: { id: customerId } });
    }
    if (previousAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previousAdminEmails;
  }
});
