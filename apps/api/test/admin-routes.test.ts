import assert from "node:assert/strict";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";
import { adminRoutes } from "../src/routes/admin";
import { adminCommerceRoutes } from "../src/routes/admin-commerce";
import { adminUserRoutes } from "../src/routes/admin-users";
import { adminReconciliationRoutes, adminReconciliationReviewRoutes } from "../src/routes/admin-reconciliation";
import { adminPaymentProviderRoutes } from "../src/routes/admin-payment-providers";
import { findSession, hashToken, prisma, randomToken } from "../src/lib/auth";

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

test("admin API returns 403 for a signed-in customer and allows an allowlisted admin", async () => {
  const previousAdminEmails = process.env.ADMIN_EMAILS;
  const suffix = randomToken().slice(0, 12);
  const customerEmail = `customer-${suffix}@example.com`;
  const adminEmail = `admin-${suffix}@example.com`;
  process.env.ADMIN_EMAILS = adminEmail;
  const customerToken = randomToken();
  const adminToken = randomToken();
  const expiresAt = new Date(Date.now() + 60_000);
  let customerId: string | undefined;
  let adminId: string | undefined;

  const app = createApp(services, { logger: false });
  app.register(adminRoutes);
  try {
    const customer = await prisma.user.create({
      data: { email: customerEmail, name: "Customer", passwordHash: "test-password-hash" },
    });
    customerId = customer.id;
    const admin = await prisma.user.create({
      data: { email: adminEmail, name: "Admin", passwordHash: "test-password-hash" },
    });
    adminId = admin.id;

    await prisma.session.createMany({
      data: [
        { token: hashToken(customerToken), userId: customer.id, expiresAt },
        { token: hashToken(adminToken), userId: admin.id, expiresAt },
      ],
    });

    const customerResponse = await app.inject({
      method: "GET",
      url: "/api/admin/me",
      headers: { cookie: `esim_session=${customerToken}` },
    });
    assert.equal(customerResponse.statusCode, 403);
    assert.deepEqual(customerResponse.json(), { error: "Недостаточно прав" });

    const adminResponse = await app.inject({
      method: "GET",
      url: "/api/admin/me",
      headers: { origin: "https://esimmobile.ru", cookie: `esim_session=${adminToken}` },
    });
    assert.equal(adminResponse.statusCode, 200);
    assert.deepEqual(adminResponse.json(), {
      id: admin.id,
      email: admin.email,
      name: "Admin",
      role: "ADMIN",
    });
    assert.equal(adminResponse.headers["cache-control"], "no-store, private");
  } finally {
    await app.close();
    if (customerId || adminId) {
      await prisma.session.deleteMany({
        where: { userId: { in: [customerId, adminId].filter((id): id is string => Boolean(id)) } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [customerId, adminId].filter((id): id is string => Boolean(id)) } },
      });
    }
    if (previousAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previousAdminEmails;
  }
});


test("blocking a customer revokes every existing session", async () => {
  const previousAdminEmails = process.env.ADMIN_EMAILS;
  const suffix = randomToken().slice(0, 12);
  const customerEmail = `blocked-customer-${suffix}@example.com`;
  const adminEmail = `blocking-admin-${suffix}@example.com`;
  process.env.ADMIN_EMAILS = adminEmail;
  const customerToken = randomToken();
  const secondCustomerToken = randomToken();
  const adminToken = randomToken();
  const expiresAt = new Date(Date.now() + 60_000);
  let customerId: string | undefined;
  let adminId: string | undefined;
  const app = createApp(services, { logger: false });
  app.register(adminUserRoutes);

  try {
    const customer = await prisma.user.create({
      data: { email: customerEmail, name: "Customer", passwordHash: "test-password-hash" },
    });
    customerId = customer.id;
    const admin = await prisma.user.create({
      data: { email: adminEmail, name: "Admin", passwordHash: "test-password-hash" },
    });
    adminId = admin.id;

    await prisma.session.createMany({
      data: [
        { token: hashToken(customerToken), userId: customer.id, expiresAt },
        { token: hashToken(secondCustomerToken), userId: customer.id, expiresAt },
        { token: hashToken(adminToken), userId: admin.id, expiresAt },
      ],
    });

    assert.ok(await findSession(customerToken));
    assert.ok(await findSession(secondCustomerToken));

    const response = await app.inject({
      method: "PATCH",
      url: `/api/admin/users/${customer.id}/status`,
      headers: { origin: "https://esimmobile.ru", cookie: `esim_session=${adminToken}` },
      payload: { blocked: true, reason: "Security test block" },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().changed, undefined);
    assert.ok(response.json().blockedAt);

    assert.equal(await findSession(customerToken), null);
    assert.equal(await findSession(secondCustomerToken), null);
    assert.equal(await prisma.session.count({ where: { userId: customer.id } }), 0);

    const blockedUserResponse = await app.inject({
      method: "GET",
      url: `/api/admin/users/${customer.id}`,
      headers: { cookie: `esim_session=${customerToken}` },
    });
    assert.equal(blockedUserResponse.statusCode, 401);
  } finally {
    await app.close();
    if (customerId || adminId) {
      await prisma.session.deleteMany({
        where: { userId: { in: [customerId, adminId].filter((id): id is string => Boolean(id)) } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [customerId, adminId].filter((id): id is string => Boolean(id)) } },
      });
    }
    if (previousAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previousAdminEmails;
  }
});


test("admin user detail does not expose credentials or session tokens", async () => {
  const previousAdminEmails = process.env.ADMIN_EMAILS;
  const suffix = randomToken().slice(0, 12);
  const customerEmail = `detail-customer-${suffix}@example.com`;
  const adminEmail = `detail-admin-${suffix}@example.com`;
  process.env.ADMIN_EMAILS = adminEmail;
  const adminToken = randomToken();
  const customerToken = randomToken();
  const expiresAt = new Date(Date.now() + 60_000);
  let customerId: string | undefined;
  let adminId: string | undefined;
  const app = createApp(services, { logger: false });
  app.register(adminUserRoutes);

  try {
    const customer = await prisma.user.create({
      data: { email: customerEmail, name: "Customer", passwordHash: "must-not-leak-password-hash" },
    });
    customerId = customer.id;
    const admin = await prisma.user.create({
      data: { email: adminEmail, name: "Admin", passwordHash: "admin-password-hash" },
    });
    adminId = admin.id;
    await prisma.session.createMany({
      data: [
        { token: hashToken(adminToken), userId: admin.id, expiresAt },
        { token: hashToken(customerToken), userId: customer.id, expiresAt },
      ],
    });

    const response = await app.inject({
      method: "GET",
      url: `/api/admin/users/${customer.id}`,
      headers: { origin: "https://esimmobile.ru", cookie: `esim_session=${adminToken}` },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(response.headers["cache-control"], "no-store, private");
    const body = response.json();
    assert.equal(body.id, customer.id);
    assert.equal(body.email, customer.email);
    assert.equal("passwordHash" in body, false);
    assert.equal("sessions" in body, false);
    assert.equal(JSON.stringify(body).includes("must-not-leak-password-hash"), false);
    assert.equal(JSON.stringify(body).includes(adminToken), false);
    assert.equal(JSON.stringify(body).includes(customerToken), false);
  } finally {
    await app.close();
    if (customerId || adminId) {
      await prisma.session.deleteMany({
        where: { userId: { in: [customerId, adminId].filter((id): id is string => Boolean(id)) } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [customerId, adminId].filter((id): id is string => Boolean(id)) } },
      });
    }
    if (previousAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previousAdminEmails;
  }
});

test("admin user blocking rejects self-block and blocking another admin", async () => {
  const previousAdminEmails = process.env.ADMIN_EMAILS;
  const suffix = randomToken().slice(0, 12);
  const adminEmail = `protected-admin-${suffix}@example.com`;
  const otherAdminEmail = `other-admin-${suffix}@example.com`;
  process.env.ADMIN_EMAILS = `${adminEmail},${otherAdminEmail}`;
  const adminToken = randomToken();
  const expiresAt = new Date(Date.now() + 60_000);
  let adminId: string | undefined;
  let otherAdminId: string | undefined;
  const app = createApp(services, { logger: false });
  app.register(adminUserRoutes);

  try {
    const admin = await prisma.user.create({
      data: { email: adminEmail, name: "Admin", passwordHash: "test-password-hash" },
    });
    adminId = admin.id;
    const otherAdmin = await prisma.user.create({
      data: { email: otherAdminEmail, name: "Other admin", passwordHash: "test-password-hash" },
    });
    otherAdminId = otherAdmin.id;
    await prisma.session.create({
      data: { token: hashToken(adminToken), userId: admin.id, expiresAt },
    });

    const selfBlock = await app.inject({
      method: "PATCH",
      url: `/api/admin/users/${admin.id}/status`,
      headers: { origin: "https://esimmobile.ru", cookie: `esim_session=${adminToken}` },
      payload: { blocked: true, reason: "Self block test" },
    });
    assert.equal(selfBlock.statusCode, 400);

    const otherAdminBlock = await app.inject({
      method: "PATCH",
      url: `/api/admin/users/${otherAdmin.id}/status`,
      headers: { origin: "https://esimmobile.ru", cookie: `esim_session=${adminToken}` },
      payload: { blocked: true, reason: "Admin block test" },
    });
    assert.equal(otherAdminBlock.statusCode, 403);
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).blockedAt, null);
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: otherAdmin.id } })).blockedAt, null);
  } finally {
    await app.close();
    if (adminId || otherAdminId) {
      await prisma.session.deleteMany({
        where: { userId: { in: [adminId, otherAdminId].filter((id): id is string => Boolean(id)) } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [adminId, otherAdminId].filter((id): id is string => Boolean(id)) } },
      });
    }
    if (previousAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previousAdminEmails;
  }
});

test("unblocking a customer clears the block without restoring revoked sessions", async () => {
  const previousAdminEmails = process.env.ADMIN_EMAILS;
  const suffix = randomToken().slice(0, 12);
  const customerEmail = `unblocked-customer-${suffix}@example.com`;
  const adminEmail = `unblocking-admin-${suffix}@example.com`;
  process.env.ADMIN_EMAILS = adminEmail;
  const adminToken = randomToken();
  const customerToken = randomToken();
  const expiresAt = new Date(Date.now() + 60_000);
  let customerId: string | undefined;
  let adminId: string | undefined;
  const app = createApp(services, { logger: false });
  app.register(adminUserRoutes);

  try {
    const customer = await prisma.user.create({
      data: {
        email: customerEmail,
        name: "Customer",
        passwordHash: "test-password-hash",
        blockedAt: new Date(),
        blockedReason: "Previous security block",
      },
    });
    customerId = customer.id;
    const admin = await prisma.user.create({
      data: { email: adminEmail, name: "Admin", passwordHash: "test-password-hash" },
    });
    adminId = admin.id;
    await prisma.session.createMany({
      data: [
        { token: hashToken(adminToken), userId: admin.id, expiresAt },
      ],
    });

    const response = await app.inject({
      method: "PATCH",
      url: `/api/admin/users/${customer.id}/status`,
      headers: { origin: "https://esimmobile.ru", cookie: `esim_session=${adminToken}` },
      payload: { blocked: false },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(response.json().blockedAt, null);
    assert.equal(response.json().blockedReason, null);
    assert.equal(await findSession(customerToken), null);
    assert.equal(await prisma.session.count({ where: { userId: customer.id } }), 0);
  } finally {
    await app.close();
    if (customerId || adminId) {
      await prisma.session.deleteMany({
        where: { userId: { in: [customerId, adminId].filter((id): id is string => Boolean(id)) } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [customerId, adminId].filter((id): id is string => Boolean(id)) } },
      });
    }
    if (previousAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previousAdminEmails;
  }
});
