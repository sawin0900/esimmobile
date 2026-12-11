import assert from "node:assert/strict";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";
import { authRoutes } from "../src/routes/auth";

const services: CatalogServices = {
  isConfigured: () => false,
  getCategories: async () => [],
  searchProducts: async () => [],
  getProduct: async () => null,
  getAllEsimProducts: async () => ({ items: [] }),
};

test("favorites routes fail closed for unauthenticated requests", async () => {
  const app = createApp(services, { logger: false });
  app.register(authRoutes);
  try {
    const get = await app.inject({ method: "GET", url: "/api/account/favorites" });
    const add = await app.inject({
      method: "POST",
      url: "/api/account/favorites",
      payload: { productId: "demo-TR-5gb-7d", productName: "Турция — 5 ГБ" },
    });
    const remove = await app.inject({
      method: "DELETE",
      url: "/api/account/favorites",
      payload: { productId: "demo-TR-5gb-7d" },
    });

    assert.equal(get.statusCode, 401);
    assert.equal(add.statusCode, 401);
    assert.equal(remove.statusCode, 401);
  } finally {
    await app.close();
  }
});
