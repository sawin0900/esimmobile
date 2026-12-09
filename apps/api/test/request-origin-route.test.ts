import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app";

test("rejects cross-origin browser mutations before route handlers", async () => {
  const previousAppUrl = process.env.APP_URL;
  process.env.APP_URL = "https://esimmobile.ru";
  const services = {
    isConfigured: () => false,
    getCategories: async () => [],
    searchProducts: async () => [],
    getProduct: async () => null,
    getAllEsimProducts: async () => ({ items: [] }),
  };
  const app = createApp(services, { logger: false });
  app.post("/__test/mutation", async () => ({ changed: true }));
  try {
    const rejected = await app.inject({
      method: "POST",
      url: "/__test/mutation",
      headers: { origin: "https://attacker.example" },
    });
    assert.equal(rejected.statusCode, 403);

    const cookieMutationWithoutOrigin = await app.inject({
      method: "POST",
      url: "/__test/mutation",
      headers: { cookie: "esim_session=test-session" },
    });
    assert.equal(cookieMutationWithoutOrigin.statusCode, 403);

    const accepted = await app.inject({
      method: "POST",
      url: "/__test/mutation",
      headers: { origin: "https://esimmobile.ru" },
    });
    assert.equal(accepted.statusCode, 200);

    const serverToServer = await app.inject({
      method: "POST",
      url: "/__test/mutation",
    });
    assert.equal(serverToServer.statusCode, 200);
  } finally {
    await app.close();
    if (previousAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousAppUrl;
  }
});
