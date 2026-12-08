import assert from "node:assert/strict";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";
import { getAllEsimProducts as loadAllMockedProducts } from "../src/services/foxreload";

const validProduct = {
  id: "product-1",
  name: "Travel eSIM",
  price: 250,
  currency: "RUB",
  attributes: {
    internet_gb: 5,
    package_period_days: 7,
  },
};

const defaultServices: CatalogServices = {
  isConfigured: () => true,
  getCategories: async () => [],
  searchProducts: async () => [],
  getProduct: async (id) => ({ ...validProduct, id }),
  getAllEsimProducts: async () => ({ items: [validProduct] }),
};

async function getResponse(
  url: string,
  overrides: Partial<CatalogServices> = {},
) {
  const app = createApp({ ...defaultServices, ...overrides }, { logger: false });
  try {
    return await app.inject({ method: "GET", url });
  } finally {
    await app.close();
  }
}

test("GET /api/catalog/products returns validated supplier products", async () => {
  const response = await getResponse("/api/catalog/products", {
    getAllEsimProducts: async () => loadAllMockedProducts(async () => ({ items: [validProduct] })),
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().items, [validProduct]);
});

test("GET /api/catalog/products preserves a valid empty catalog", async () => {
  const response = await getResponse("/api/catalog/products", {
    getAllEsimProducts: async () => loadAllMockedProducts(async () => ({ items: [] })),
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().items, []);
  assert.equal(response.json().total, 0);
});

test("GET /api/catalog/products reports an invalid supplier response generically", async () => {
  const response = await getResponse("/api/catalog/products", {
    getAllEsimProducts: async () => loadAllMockedProducts(async () => ({ items: "invalid" })),
  });

  assert.equal(response.statusCode, 503);
  assert.deepEqual(response.json(), { error: "Не удалось загрузить товары" });
});

test("GET /api/catalog/products hides FoxReload failure details", async () => {
  const failure = Object.assign(new Error("upstream private detail"), { statusCode: 502 });
  const response = await getResponse("/api/catalog/products", {
    getAllEsimProducts: async () => { throw failure; },
  });

  assert.equal(response.statusCode, 502);
  assert.deepEqual(response.json(), { error: "Не удалось загрузить товары" });
  assert.doesNotMatch(response.body, /upstream private detail/);
});

test("GET /api/catalog/products accepts a daily reduced-speed limit only with its GB amount", async () => {
  const dailyLimit = {
    ...validProduct,
    attributes: {
      internet_gb: 2,
      package_period_days: 7,
      internet_unlimited: true,
      data_usage_type: "daily_limit_reduced",
    },
  };
  const response = await getResponse("/api/catalog/products", {
    getAllEsimProducts: async () => loadAllMockedProducts(async () => ({ items: [dailyLimit] })),
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().items, [dailyLimit]);
});

test("GET /api/catalog/products/:id rejects a product without a valid matching ID", async () => {
  const response = await getResponse("/api/catalog/products/product-1", {
    getProduct: async () => ({ ...validProduct, id: "" }),
  });

  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.json(), { error: "Товар недоступен" });
});

test("GET /api/catalog/products/:id rejects invalid currency types", async () => {
  const response = await getResponse("/api/catalog/products/product-1", {
    getProduct: async () => ({ ...validProduct, currency: { code: "RUB" } }),
  });

  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.json(), { error: "Товар недоступен" });
});

test("createApp exposes no order, checkout, or payment routes", async () => {
  const app = createApp(defaultServices, { logger: false });
  try {
    for (const [method, url] of [
      ["POST", "/api/orders"],
      ["POST", "/api/checkout"],
      ["POST", "/api/payments"],
    ] as const) {
      const response = await app.inject({ method, url });
      assert.equal(response.statusCode, 404, `${method} ${url} must remain unavailable`);
    }
  } finally {
    await app.close();
  }
});
