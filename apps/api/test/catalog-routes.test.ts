import assert from "node:assert/strict";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";

const validProduct = {
  id: "product-1",
  deliveryType: "esim",
  name: "Travel eSIM",
  price: 250,
  currency: "RUB",
  quantity: 10,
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

function catalogProduct(
  id: string,
  name: string,
  countryCode: string,
  price: number,
  internetGb: number,
  days: number,
  extraAttributes: Record<string, unknown> = {},
) {
  return {
    ...validProduct,
    id,
    name,
    price,
    attributes: {
      ...validProduct.attributes,
      country_code: countryCode,
      internet_gb: internetGb,
      package_period_days: days,
      ...extraAttributes,
    },
  };
}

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
    getAllEsimProducts: async () => ({ items: [validProduct] }),
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().items, [{ ...validProduct, price: 288 }]);
  assert.equal(response.json().total, 1);
  assert.equal(response.json().pageSize, 24);
});

test("GET /api/catalog/products returns one bounded page with total and page metadata", async () => {
  const products = Array.from({ length: 30 }, (_, index) => ({
    ...validProduct,
    id: `product-${String(index + 1).padStart(2, "0")}`,
    price: index + 1,
  }));
  const response = await getResponse("/api/catalog/products?limit=24&page=2", {
    getAllEsimProducts: async () => ({ items: products }),
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.json().items.length, 6);
  assert.deepEqual(
    {
      total: response.json().total,
      catalogTotal: response.json().catalogTotal,
      page: response.json().page,
      pageSize: response.json().pageSize,
      pageCount: response.json().pageCount,
    },
    { total: 30, catalogTotal: 30, page: 2, pageSize: 24, pageCount: 2 },
  );
  assert.equal(response.json().items[0].id, "product-25");
});

test("GET /api/catalog/products filters and sorts across the full catalog", async () => {
  const products = [
    catalogProduct("turkey-small", "Turkey Starter", "TR", 100, 1, 7),
    catalogProduct("turkey-unlimited", "Turkey Unlimited", "TR", 500, 10, 14, { internet_unlimited: true }),
    catalogProduct("europe-region", "Europe Regional", "FR,DE", 300, 5, 30),
    catalogProduct("us-traveler", "US Traveler", "US", 200, 2, 10),
    catalogProduct("turkey-daily", "Turkey Daily", "TR", 150, 2, 7, {
      internet_unlimited: true,
      data_usage_type: "daily_limit_reduced",
    }),
  ];

  const searched = await getResponse("/api/catalog/products?q=turkey&country=TR", {
    getAllEsimProducts: async () => ({ items: products }),
  });
  assert.equal(searched.json().total, 3);

  const region = await getResponse("/api/catalog/products?scope=region", {
    getAllEsimProducts: async () => ({ items: products }),
  });
  assert.deepEqual(region.json().items.map((product: { id: string }) => product.id), ["europe-region"]);

  const unlimited = await getResponse("/api/catalog/products?type=unlimited", {
    getAllEsimProducts: async () => ({ items: products }),
  });
  assert.deepEqual(unlimited.json().items.map((product: { id: string }) => product.id), ["turkey-unlimited"]);

  for (const [sort, expectedId] of [
    ["price-desc", "turkey-unlimited"],
    ["gb-desc", "turkey-unlimited"],
    ["days-desc", "europe-region"],
  ] as const) {
    const sorted = await getResponse(`/api/catalog/products?sort=${sort}`, {
      getAllEsimProducts: async () => ({ items: products }),
    });
    assert.equal(sorted.json().items[0].id, expectedId);
  }

  const ranged = await getResponse(
    "/api/catalog/products?country=TR&type=normal&minGb=2&maxGb=5&maxDays=14&minPrice=140&maxPrice=300&sort=price-desc",
    { getAllEsimProducts: async () => ({ items: products }) },
  );
  assert.deepEqual(ranged.json().items.map((product: { id: string }) => product.id), ["turkey-daily"]);

  const durationRange = await getResponse("/api/catalog/products?country=TR&minDays=8&maxDays=15", {
    getAllEsimProducts: async () => ({ items: products }),
  });
  assert.deepEqual(durationRange.json().items.map((product: { id: string }) => product.id), ["turkey-unlimited"]);
});

test("GET /api/catalog/products applies price filters to displayed retail prices", async () => {
  const response = await getResponse("/api/catalog/products?minPrice=110&maxPrice=120", {
    getAllEsimProducts: async () => ({ items: [catalogProduct("retail-price", "Retail price", "TR", 100, 1, 7)] }),
  });

  assert.equal(response.json().total, 1);
  assert.equal(response.json().items[0].price, 115);
});

test("GET /api/catalog/products returns empty pages and handles page boundaries", async () => {
  const products = Array.from({ length: 25 }, (_, index) => ({
    ...validProduct,
    id: `product-${index + 1}`,
    price: index + 1,
  }));
  const lastPage = await getResponse("/api/catalog/products?page=2", {
    getAllEsimProducts: async () => ({ items: products }),
  });
  assert.equal(lastPage.json().items.length, 1);
  assert.equal(lastPage.json().total, 25);
  assert.equal(lastPage.json().pageCount, 2);

  const beyondLastPage = await getResponse("/api/catalog/products?page=3", {
    getAllEsimProducts: async () => ({ items: products }),
  });
  assert.deepEqual(beyondLastPage.json().items, []);
  assert.equal(beyondLastPage.json().total, 25);

  const noMatches = await getResponse("/api/catalog/products?q=no-such-country", {
    getAllEsimProducts: async () => ({ items: products }),
  });
  assert.deepEqual(noMatches.json().items, []);
  assert.equal(noMatches.json().total, 0);
  assert.equal(noMatches.json().pageCount, 0);
});

test("GET /api/catalog/products preserves a valid empty catalog", async () => {
  const response = await getResponse("/api/catalog/products", {
    getAllEsimProducts: async () => ({ items: [] }),
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().items, []);
  assert.equal(response.json().total, 0);
});

test("GET /api/catalog/products reports an invalid supplier response generically", async () => {
  const response = await getResponse("/api/catalog/products", {
    getAllEsimProducts: async () => ({ items: "invalid" }),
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
    getAllEsimProducts: async () => ({ items: [dailyLimit] }),
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().items, [{ ...dailyLimit, price: 288 }]);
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

test("GET /api/catalog/search excludes non-eSIM delivery products", async () => {
  const response = await getResponse("/api/catalog/search?q=travel", {
    searchProducts: async () => [
      validProduct,
      { ...validProduct, id: "topup-1", deliveryType: "topup" },
    ],
  });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), [{ ...validProduct, price: 288 }]);
});

test("GET /api/catalog/products/:id rejects non-eSIM delivery products", async () => {
  const response = await getResponse("/api/catalog/products/topup-1", {
    getProduct: async () => ({ ...validProduct, id: "topup-1", deliveryType: "topup" }),
  });
  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.json(), { error: "Товар недоступен" });
});
