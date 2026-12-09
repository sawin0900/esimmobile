import assert from "node:assert/strict";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";
import { adminRoutes } from "../src/routes/admin";

const services: CatalogServices = {
  isConfigured: () => false,
  getCategories: async () => [],
  searchProducts: async () => [],
  getProduct: async () => null,
  getAllEsimProducts: async () => ({ items: [] }),
};

test("admin API rejects unauthenticated requests before querying admin data", async () => {
  const app = createApp(services, { logger: false });
  app.register(adminRoutes);
  try {
    for (const url of ["/api/admin/me", "/api/admin/overview", "/api/admin/orders", "/api/admin/payments", "/api/admin/users", "/api/admin/esims", "/api/admin/webhooks/foxreload", "/api/admin/webhooks/pally", "/api/admin/catalog", "/api/admin/integrations/database-check", "/api/admin/integrations/foxreload-check", "/api/admin/payments/test/pally-status", "/api/admin/orders/test/foxreload-status"]) {
      const response = await app.inject({ method: "GET", url });
      assert.equal(response.statusCode, 401, url);
    }
  } finally {
    await app.close();
  }
});
