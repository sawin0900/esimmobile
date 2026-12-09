import assert from "node:assert/strict";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";
import { adminRoutes } from "../src/routes/admin";
import { adminCommerceRoutes } from "../src/routes/admin-commerce";
import { adminUserRoutes } from "../src/routes/admin-users";
import { adminReconciliationRoutes, adminReconciliationReviewRoutes } from "../src/routes/admin-reconciliation";
import { adminPaymentProviderRoutes } from "../src/routes/admin-payment-providers";
import { hashToken, prisma } from "../src/lib/auth";

const services: CatalogServices = {
  isConfigured: () => false,
  getCategories: async () => [],
  searchProducts: async () => [],
  getProduct: async () => null,
  getAllEsimProducts: async () => ({ items: [] }),
};

function registerAdminRoutes(app: ReturnType<typeof createApp>) {
  app.register(adminRoutes);
  app.register(adminCommerceRoutes);
  app.register(adminUserRoutes);
  app.register(adminReconciliationRoutes);
  app.register(adminReconciliationReviewRoutes);
  app.register(adminPaymentProviderRoutes);
}

test("admin API rejects unauthenticated requests before querying admin data", async () => {
  const app = createApp(services, { logger: false });
  registerAdminRoutes(app);
  try {
    const protectedUrls = ["/api/admin/me", "/api/admin/overview", "/api/admin/orders", "/api/admin/payments", "/api/admin/users", "/api/admin/users/test", "/api/admin/esims", "/api/admin/webhooks/foxreload", "/api/admin/webhooks/pally", "/api/admin/catalog", "/api/admin/finance", "/api/admin/audit-log", "/api/admin/catalog/pricing-drafts", "/api/admin/support/tickets", "/api/admin/promos", "/api/admin/integrations/database-check", "/api/admin/integrations/foxreload-check", "/api/admin/payments/test/pally-status", "/api/admin/orders/test/foxreload-status", "/api/admin/reconciliation", "/api/admin/reconciliation/reviews?sourceKind=FULFILLMENT&sourceId=test", "/api/admin/payment-providers"];
    for (const url of protectedUrls) {
      const response = await app.inject({ method: "GET", url });
      assert.equal(response.statusCode, 401, url);
    }
    const userBlockWrite = await app.inject({ method: "PATCH", url: "/api/admin/users/test/status", payload: { blocked: true, reason: "Test reason" } });
    assert.equal(userBlockWrite.statusCode, 401);
    const writeResponse = await app.inject({ method: "PUT", url: "/api/admin/catalog/test-product/pricing-draft", payload: { productName: "Test", supplierPrice: 10, markupPercent: 20 } });
    assert.equal(writeResponse.statusCode, 401);
    const publicInvalidTicket = await app.inject({ method: "POST", url: "/api/support/tickets", payload: { email: "bad", subject: "Help", message: "This message is long enough" } });
    assert.equal(publicInvalidTicket.statusCode, 400);
    const providerWrite = await app.inject({ method: "PUT", url: "/api/admin/payment-providers", payload: { provider: "PALLY", enabled: true } });
    assert.equal(providerWrite.statusCode, 401);
    const promoWrite = await app.inject({ method: "POST", url: "/api/admin/promos", payload: { code: "TEST10", discountType: "PERCENT", discountValue: 10 } });
    assert.equal(promoWrite.statusCode, 401);
    const ticketWrite = await app.inject({ method: "PATCH", url: "/api/admin/support/tickets/test", payload: { status: "RESOLVED" } });
    assert.equal(ticketWrite.statusCode, 401);
    const reconciliationReviewWrite = await app.inject({ method: "POST", url: "/api/admin/reconciliation/reviews", payload: { sourceKind: "FULFILLMENT", sourceId: "test", decision: "NO_ACTION", notes: "Reviewed manually", confirmation: "CONFIRM REVIEW" } });
    assert.equal(reconciliationReviewWrite.statusCode, 401);
  } finally {
    await app.close();
  }
});

test("admin API returns 403 for a signed-in customer and allows an allowlisted admin", async (t) => {
  const previousAdminEmails = process.env.ADMIN_EMAILS;
  process.env.ADMIN_EMAILS = "admin@example.com";
  t.after(() => {
    if (previousAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previousAdminEmails;
  });

  const expiresAt = new Date(Date.now() + 60_000);
  const sessions = new Map([
    [hashToken("customer-session"), {
      id: "customer-session-id",
      token: hashToken("customer-session"),
      userId: "customer-user-id",
      expiresAt,
      user: { id: "customer-user-id", email: "customer@example.com", name: "Customer" },
    }],
    [hashToken("admin-session"), {
      id: "admin-session-id",
      token: hashToken("admin-session"),
      userId: "admin-user-id",
      expiresAt,
      user: { id: "admin-user-id", email: "admin@example.com", name: "Admin" },
    }],
  ]);

  t.mock.method(prisma.session, "findUnique", (async (args: any) => sessions.get(args.where.token) ?? null) as any);

  const app = createApp(services, { logger: false });
  app.register(adminRoutes);
  try {
    const customerResponse = await app.inject({
      method: "GET",
      url: "/api/admin/me",
      headers: { cookie: "esim_session=customer-session" },
    });
    assert.equal(customerResponse.statusCode, 403);
    assert.deepEqual(customerResponse.json(), { error: "Недостаточно прав" });

    const adminResponse = await app.inject({
      method: "GET",
      url: "/api/admin/me",
      headers: { cookie: "esim_session=admin-session" },
    });
    assert.equal(adminResponse.statusCode, 200);
    assert.deepEqual(adminResponse.json(), {
      id: "admin-user-id",
      email: "admin@example.com",
      name: "Admin",
      role: "ADMIN",
    });
    assert.equal(adminResponse.headers["cache-control"], "no-store, private");
  } finally {
    await app.close();
  }
});
