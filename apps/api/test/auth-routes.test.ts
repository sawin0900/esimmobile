import assert from "node:assert/strict";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";
import { authRoutes } from "../src/routes/auth";
import { prisma } from "../src/lib/auth";

const services: CatalogServices = {
  isConfigured: () => false,
  getCategories: async () => [],
  searchProducts: async () => [],
  getProduct: async () => null,
  getAllEsimProducts: async () => ({ items: [] }),
};

test("auth routes cover registration, login, reset responses, and authenticated account reads", async () => {
  const suffix = Date.now() + "-" + Math.random().toString(16).slice(2);
  const email = "auth-route-" + suffix + "@example.com";
  const password = "StrongPass123";
  let userId: string | undefined;
  const app = createApp(services, { logger: false });
  app.register(authRoutes);

  try {
    const invalidRegistration = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress: "198.51.100.31",
      payload: { email, password: "short", password2: "short", agree: true },
    });
    assert.equal(invalidRegistration.statusCode, 400);

    const registration = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress: "198.51.100.32",
      payload: { email, name: "Route Test", password, password2: password, agree: true },
    });
    assert.equal(registration.statusCode, 200);
    assert.equal(registration.json().user.email, email);
    const registrationCookie = registration.headers["set-cookie"];
    assert.ok(registrationCookie);
    assert.match(String(registrationCookie), /HttpOnly/i);
    assert.match(String(registrationCookie), /Secure/i);
    assert.match(String(registrationCookie), /SameSite=Lax/i);

    const user = await prisma.user.findUnique({ where: { email } });
    assert.ok(user);
    userId = user.id;

    const duplicateRegistration = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress: "198.51.100.36",
      payload: { email, name: "Another Name", password, password2: password, agree: true },
    });
    assert.equal(duplicateRegistration.statusCode, 409);
    assert.deepEqual(duplicateRegistration.json(), {
      error: "Пользователь с таким email уже существует",
    });

    const login = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress: "198.51.100.33",
      payload: { email: email.toUpperCase(), password },
    });
    assert.equal(login.statusCode, 200);
    assert.equal(login.json().user.id, user.id);
    assert.ok(login.headers["set-cookie"]);

    const cookie = String(login.headers["set-cookie"]).split(";")[0];
    const me = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    assert.equal(me.statusCode, 200);
    assert.deepEqual(me.json(), { id: user.id, email, name: "Route Test" });
    assert.equal(me.headers["cache-control"], "no-store, private");

    const orders = await app.inject({ method: "GET", url: "/api/account/orders", headers: { cookie } });
    assert.equal(orders.statusCode, 200);
    assert.deepEqual(orders.json(), { items: [] });
    assert.equal(orders.headers["cache-control"], "no-store, private");

    const profile = await app.inject({ method: "GET", url: "/api/account/profile", headers: { cookie } });
    assert.equal(profile.statusCode, 200);
    assert.equal(profile.json().email, email);
    assert.equal(profile.headers["cache-control"], "no-store, private");

    const esims = await app.inject({ method: "GET", url: "/api/account/esims", headers: { cookie } });
    assert.equal(esims.statusCode, 200);
    assert.deepEqual(esims.json(), { items: [] });
    assert.equal(esims.headers["cache-control"], "no-store, private");

    const forgotUnknown = await app.inject({
      method: "POST",
      url: "/api/auth/forgot-password",
      remoteAddress: "198.51.100.34",
      payload: { email: "unknown-" + suffix + "@example.com" },
    });
    assert.equal(forgotUnknown.statusCode, 200);
    assert.equal(
      forgotUnknown.json().message,
      "Если аккаунт с таким email существует, инструкция по восстановлению будет отправлена.",
    );

    const invalidReset = await app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      remoteAddress: "198.51.100.35",
      payload: { token: "invalid", password },
    });
    assert.equal(invalidReset.statusCode, 400);
  } finally {
    await app.close();
    if (userId) {
      await prisma.passwordResetToken.deleteMany({ where: { userId } });
      await prisma.session.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
  }
});

test("registration rate limit returns 429 after five requests from one IP", async () => {
  const app = createApp(services, { logger: false });
  app.register(authRoutes);
  const remoteAddress = "198.51.100.90";
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        remoteAddress,
        payload: { email: "invalid" },
      });
      assert.equal(response.statusCode, 400);
    }

    const limited = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress,
      payload: { email: "invalid" },
    });
    assert.equal(limited.statusCode, 429);
    assert.deepEqual(limited.json(), { error: "Слишком много попыток" });
  } finally {
    await app.close();
  }
});
