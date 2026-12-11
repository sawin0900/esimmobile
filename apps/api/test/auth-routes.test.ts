import assert from "node:assert/strict";
import test from "node:test";
import { createApp, type CatalogServices } from "../src/app";
import { authRoutes } from "../src/routes/auth";
import { createSession, hashToken, prisma } from "../src/lib/auth";
import type { RateLimitStore } from "../src/lib/rate-limit";
import { encryptEsimSecret } from "../src/lib/esim-secrets";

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
  const attackerPassword = "AttackerPass123";
  const ownerPassword = "OwnerChosenPass456";
  let userId: string | undefined;
  let otherUserId: string | undefined;
  let orderId: string | undefined;
  const previousEsimKey = process.env.ESIM_ENCRYPTION_KEY;
  const testEsimKey = "a".repeat(64);
  process.env.ESIM_ENCRYPTION_KEY = testEsimKey;
  let verificationToken = "";
  let resetEmailStarted = false;
  let resetEmailToken = "";
  let resetEmailCount = 0;
  let resetEmailFailure: Error | undefined;
  const app = createApp(services, { logger: false });
  app.register(authRoutes, {
    sendVerificationEmail: async (_to, token) => { verificationToken = token; },
    sendPasswordResetEmail: async (_to, token) => {
      resetEmailStarted = true;
      resetEmailCount += 1;
      resetEmailToken = token;
      if (resetEmailFailure) throw resetEmailFailure;
    },
  });

  try {
    const invalidRegistration = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress: "198.51.100.31",
      payload: { email: "invalid", agree: true },
    });
    assert.equal(invalidRegistration.statusCode, 400);

    const registration = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress: "198.51.100.32",
      payload: { email, name: "Route Test", password: attackerPassword, password2: attackerPassword, agree: true },
    });
    assert.equal(registration.statusCode, 202);
    assert.equal(registration.json().ok, true);
    assert.equal(registration.headers["set-cookie"], undefined);
    assert.match(verificationToken, /^[a-f0-9]{64}$/);

    const notCreatedBeforeVerification = await prisma.user.findUnique({ where: { email } });
    assert.equal(notCreatedBeforeVerification, null);
    const pending = await prisma.pendingRegistration.findUnique({ where: { email } });
    assert.ok(pending);
    assert.equal("passwordHash" in pending, false);
    assert.equal(pending.expiresAt.getTime() - pending.createdAt.getTime() <= 24 * 60 * 60 * 1000, true);

    const duplicateRegistration = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress: "198.51.100.36",
      payload: { email, name: "Another Name", password: attackerPassword, password2: attackerPassword, agree: true },
    });
    assert.equal(duplicateRegistration.statusCode, registration.statusCode);
    assert.deepEqual(duplicateRegistration.json(), registration.json());

    const originalVerificationToken = verificationToken;
    const resendMessage = "Если для этого адреса доступно подтверждение, инструкция будет отправлена повторно.";
    const resendDuringCooldown = await app.inject({
      method: "POST",
      url: "/api/auth/resend-verification",
      remoteAddress: "198.51.100.44",
      payload: { email },
    });
    assert.equal(resendDuringCooldown.statusCode, 202);
    assert.equal(resendDuringCooldown.json().message, resendMessage);
    assert.equal(verificationToken, originalVerificationToken);

    await prisma.pendingRegistration.update({
      where: { email },
      data: { lastEmailSentAt: new Date(Date.now() - 61000) },
    });
    const resend = await app.inject({
      method: "POST",
      url: "/api/auth/resend-verification",
      remoteAddress: "198.51.100.45",
      payload: { email: email.toUpperCase() },
    });
    assert.equal(resend.statusCode, 202);
    assert.equal(resend.json().message, resendMessage);
    assert.match(verificationToken, /^[a-f0-9]{64}$/);
    assert.notEqual(verificationToken, originalVerificationToken);

    const oldVerificationToken = await app.inject({
      method: "POST",
      url: "/api/auth/verify-email",
      remoteAddress: "198.51.100.46",
      payload: { token: originalVerificationToken, password: ownerPassword, password2: ownerPassword },
    });
    assert.equal(oldVerificationToken.statusCode, 400);

    const loginBeforeVerification = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress: "198.51.100.39",
      payload: { email, password: attackerPassword },
    });
    assert.equal(loginBeforeVerification.statusCode, 401);
    assert.equal(loginBeforeVerification.headers["set-cookie"], undefined);

    const verificationWithoutPassword = await app.inject({
      method: "POST",
      url: "/api/auth/verify-email",
      remoteAddress: "198.51.100.37",
      payload: { token: verificationToken },
    });
    assert.equal(verificationWithoutPassword.statusCode, 400);
    assert.equal(await prisma.user.findUnique({ where: { email } }), null);

    const verificationResponses = await Promise.all([1, 2].map(() => app.inject({
      method: "POST",
      url: "/api/auth/verify-email",
      remoteAddress: "198.51.100.37",
      payload: { token: verificationToken, password: ownerPassword, password2: ownerPassword },
    })));
    assert.deepEqual(verificationResponses.map(response => response.statusCode).sort(), [200, 400]);

    const user = await prisma.user.findUnique({ where: { email } });
    assert.ok(user);
    assert.ok(user.emailVerifiedAt);
    userId = user.id;

    const duplicateExistingRegistration = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress: "198.51.100.38",
      payload: { email, name: "Another Name", password: attackerPassword, password2: attackerPassword, agree: true },
    });
    assert.equal(duplicateExistingRegistration.statusCode, registration.statusCode);
    assert.deepEqual(duplicateExistingRegistration.json(), registration.json());

    const attackerLogin = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress: "198.51.100.40",
      payload: { email, password: attackerPassword },
    });
    assert.equal(attackerLogin.statusCode, 401);
    assert.equal(attackerLogin.headers["set-cookie"], undefined);

    const login = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress: "198.51.100.33",
      payload: { email: email.toUpperCase(), password: ownerPassword },
    });
    assert.equal(login.statusCode, 200);
    assert.equal(login.json().user.id, user.id);
    assert.ok(login.headers["set-cookie"]);

    const cookie = String(login.headers["set-cookie"]).split(";")[0];
    const me = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    assert.equal(me.statusCode, 200);
    assert.deepEqual(me.json(), { id: user.id, email, name: "Route Test", emailVerified: true });
    assert.equal(me.headers["cache-control"], "no-store, private");

    const anonymousFavorites = await app.inject({ method: "GET", url: "/api/account/favorites" });
    assert.equal(anonymousFavorites.statusCode, 401);
    const anonymousSave = await app.inject({
      method: "POST",
      url: "/api/account/favorites",
      payload: { productId: "demo-TR-5gb-7d", productName: "Турция — 5 ГБ" },
    });
    assert.equal(anonymousSave.statusCode, 401);

    const orders = await app.inject({ method: "GET", url: "/api/account/orders", headers: { cookie } });
    assert.equal(orders.statusCode, 200);
    assert.deepEqual(orders.json(), { items: [] });
    assert.equal(orders.headers["cache-control"], "no-store, private");

    const invalidFavorite = await app.inject({
      method: "POST",
      url: "/api/account/favorites",
      headers: { cookie, origin: "https://esimmobile.ru" },
      payload: { productId: "../other-user", productName: "Invalid" },
    });
    assert.equal(invalidFavorite.statusCode, 400);

    const savedFavorite = await app.inject({
      method: "POST",
      url: "/api/account/favorites",
      headers: { cookie, origin: "https://esimmobile.ru" },
      payload: { productId: "demo-TR-5gb-7d", productName: "Турция — 5 ГБ на 7 дней" },
    });
    assert.equal(savedFavorite.statusCode, 200);
    assert.equal(savedFavorite.json().item.productId, "demo-TR-5gb-7d");

    const duplicateFavorite = await app.inject({
      method: "POST",
      url: "/api/account/favorites",
      headers: { cookie, origin: "https://esimmobile.ru" },
      payload: { productId: "demo-TR-5gb-7d", productName: "Тариф Турция 5 ГБ" },
    });
    assert.equal(duplicateFavorite.statusCode, 200);
    const favorites = await app.inject({ method: "GET", url: "/api/account/favorites", headers: { cookie } });
    assert.equal(favorites.statusCode, 200);
    assert.equal(favorites.headers["cache-control"], "no-store, private");
    assert.deepEqual(favorites.json().items.map((item: { productId: string }) => item.productId), ["demo-TR-5gb-7d"]);
    assert.equal(favorites.json().items[0].productName, "Тариф Турция 5 ГБ");

    const otherUser = await prisma.user.create({
      data: {
        email: `favorites-other-${suffix}@example.com`,
        passwordHash: "not-used-in-this-test",
      },
    });
    otherUserId = otherUser.id;
    const otherToken = await createSession(otherUser.id, new Date(Date.now() + 60_000));
    const crossAccountDelete = await app.inject({
      method: "DELETE",
      url: "/api/account/favorites",
      headers: { cookie: `esim_session=${otherToken}`, origin: "https://esimmobile.ru" },
      payload: { productId: "demo-TR-5gb-7d" },
    });
    assert.equal(crossAccountDelete.statusCode, 200);
    assert.equal(crossAccountDelete.json().deleted, false);
    assert.equal((await prisma.favoriteProduct.count({ where: { userId, productId: "demo-TR-5gb-7d" } })), 1);

    const removedFavorite = await app.inject({
      method: "DELETE",
      url: "/api/account/favorites",
      headers: { cookie, origin: "https://esimmobile.ru" },
      payload: { productId: "demo-TR-5gb-7d" },
    });
    assert.equal(removedFavorite.statusCode, 200);
    assert.equal(removedFavorite.json().deleted, true);
    assert.deepEqual((await app.inject({ method: "GET", url: "/api/account/favorites", headers: { cookie } })).json(), { items: [] });

    const profile = await app.inject({ method: "GET", url: "/api/account/profile", headers: { cookie } });
    assert.equal(profile.statusCode, 200);
    assert.equal(profile.json().email, email);
    assert.equal(profile.headers["cache-control"], "no-store, private");

    const order = await prisma.order.create({
      data: {
        userId: user.id,
        status: "completed",
        total: "100.00",
        productId: "test-esim-product",
        productName: "Test eSIM",
        quantity: 1,
        fulfillmentStatus: "DELIVERED",
      },
    });
    orderId = order.id;
    const payment = await prisma.payment.create({
      data: { orderId: order.id, provider: "PALLY", status: "PAID", amount: "99.99", currency: "RUB" },
    });
    const encrypted = encryptEsimSecret({ activationCodes: ["LPA:1$test$activation"], iccid: "8901000000000000000" }, testEsimKey);
    await prisma.esim.create({
      data: {
        orderId: order.id, userId: user.id, remoteItemId: "test-remote-item-" + suffix,
        encryptedPayload: encrypted.ciphertext, encryptionIv: encrypted.iv, encryptionAuthTag: encrypted.authTag, status: "active",
      },
    });
    const hiddenUnderpayment = await app.inject({ method: "GET", url: "/api/account/esims", headers: { cookie } });
    assert.equal(hiddenUnderpayment.statusCode, 200);
    assert.deepEqual(hiddenUnderpayment.json(), { items: [] });
    assert.equal(hiddenUnderpayment.headers["cache-control"], "no-store, private");

    await prisma.payment.update({ where: { id: payment.id }, data: { amount: "100.00" } });
    const fullyPaidEsims = await app.inject({ method: "GET", url: "/api/account/esims", headers: { cookie } });
    assert.equal(fullyPaidEsims.statusCode, 200);
    assert.equal(fullyPaidEsims.json().items.length, 1);
    assert.deepEqual(fullyPaidEsims.json().items[0].activationCodes, ["LPA:1$test$activation"]);

    for (const refundStatus of ["REFUND_REVIEW", "REFUNDED"]) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: refundStatus } });
      const hiddenAfterRefund = await app.inject({ method: "GET", url: "/api/account/esims", headers: { cookie } });
      assert.equal(hiddenAfterRefund.statusCode, 200);
      assert.deepEqual(hiddenAfterRefund.json(), { items: [] }, refundStatus);
    }

    const forgotMessage = "Если аккаунт существует, запрос принят. Этот ответ не подтверждает доставку письма.";
    const forgotUnknown = await app.inject({
      method: "POST",
      url: "/api/auth/forgot-password",
      remoteAddress: "198.51.100.34",
      payload: { email: "unknown-" + suffix + "@example.com" },
    });
    assert.equal(forgotUnknown.statusCode, 202);
    assert.equal(forgotUnknown.json().message, forgotMessage);

    const forgotExisting = await app.inject({
      method: "POST",
      url: "/api/auth/forgot-password",
      remoteAddress: "198.51.100.43",
      payload: { email },
    });
    assert.equal(forgotExisting.statusCode, 202);
    assert.deepEqual(forgotExisting.json(), forgotUnknown.json());
    assert.equal(resetEmailStarted, true);
    assert.equal(resetEmailCount, 1);
    assert.match(resetEmailToken, /^[a-f0-9]{64}$/);

    const firstResetRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(resetEmailToken) },
    });
    assert.ok(firstResetRecord);
    assert.ok(firstResetRecord.expiresAt.getTime() > Date.now());

    // A request from another IP must not invalidate or replace the mailbox owner's active link.
    const repeatedForgot = await app.inject({
      method: "POST",
      url: "/api/auth/forgot-password",
      remoteAddress: "198.51.100.47",
      payload: { email },
    });
    assert.equal(repeatedForgot.statusCode, 202);
    assert.equal(resetEmailCount, 1);
    assert.equal(
      await prisma.passwordResetToken.findUnique({ where: { id: firstResetRecord.id } }) !== null,
      true,
    );

    const expiredToken = "a".repeat(64);
    const expiredRecord = await prisma.passwordResetToken.create({
      data: {
        tokenHash: hashToken(expiredToken),
        userId: user.id,
        expiresAt: new Date(Date.now() - 1000),
      },
    });
    const expiredReset = await app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      remoteAddress: "198.51.100.48",
      payload: { token: expiredToken, password: "NewOwnerPass789" },
    });
    assert.equal(expiredReset.statusCode, 400);
    await prisma.passwordResetToken.delete({ where: { id: expiredRecord.id } });

    const successfulReset = await app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      remoteAddress: "198.51.100.49",
      payload: { token: resetEmailToken, password: "NewOwnerPass789" },
    });
    assert.equal(successfulReset.statusCode, 200);
    assert.deepEqual(successfulReset.json(), { ok: true });

    const reusedReset = await app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      remoteAddress: "198.51.100.50",
      payload: { token: resetEmailToken, password: ownerPassword },
    });
    assert.equal(reusedReset.statusCode, 400);

    const revokedSession = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie },
    });
    assert.equal(revokedSession.statusCode, 401);

    const loginWithNewPassword = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress: "198.51.100.51",
      payload: { email, password: "NewOwnerPass789" },
    });
    assert.equal(loginWithNewPassword.statusCode, 200);

    resetEmailFailure = new Error("SMTP delivery failed");
    const failedDelivery = await app.inject({
      method: "POST",
      url: "/api/auth/forgot-password",
      remoteAddress: "198.51.100.52",
      payload: { email },
    });
    assert.equal(failedDelivery.statusCode, 202);
    assert.deepEqual(failedDelivery.json(), { message: forgotMessage });
    assert.equal(JSON.stringify(failedDelivery.json()).includes(resetEmailToken), false);
    const failedDeliveryTokenHash = hashToken(resetEmailToken);
    let failedDeliveryToken = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: failedDeliveryTokenHash },
    });
    for (let attempt = 0; failedDeliveryToken && attempt < 20; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 10));
      failedDeliveryToken = await prisma.passwordResetToken.findUnique({
        where: { tokenHash: failedDeliveryTokenHash },
      });
    }
    assert.equal(failedDeliveryToken, null);

    const invalidReset = await app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      remoteAddress: "198.51.100.35",
      payload: { token: "invalid", password: ownerPassword },
    });
    assert.equal(invalidReset.statusCode, 400);
  } finally {
    await app.close();
    await prisma.pendingRegistration.deleteMany({ where: { email } });
    if (orderId) {
      await prisma.esim.deleteMany({ where: { orderId } });
      await prisma.payment.deleteMany({ where: { orderId } });
      await prisma.order.deleteMany({ where: { id: orderId } });
    }
    if (previousEsimKey === undefined) delete process.env.ESIM_ENCRYPTION_KEY;
    else process.env.ESIM_ENCRYPTION_KEY = previousEsimKey;
    if (otherUserId) {
      await prisma.session.deleteMany({ where: { userId: otherUserId } });
      await prisma.user.deleteMany({ where: { id: otherUserId } });
    }
    if (userId) {
      await prisma.passwordResetToken.deleteMany({ where: { userId } });
      await prisma.session.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
  }
});

test("login rate limit returns 429 after ten requests from one IP", async () => {
  const app = createApp(services, { logger: false });
  app.register(authRoutes);
  const remoteAddress = "198.51.100.91";
  try {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/auth/login",
        remoteAddress,
        headers: { "x-forwarded-for": `203.0.113.${attempt + 1}` },
        payload: { email: "a".repeat(255), password: "WrongPass123" },
      });
      assert.equal(response.statusCode, 400);
    }

    const limited = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress,
      headers: { "x-forwarded-for": "203.0.113.99" },
      payload: { email: "a".repeat(255), password: "WrongPass123" },
    });
    assert.equal(limited.statusCode, 429);
    assert.deepEqual(limited.json(), {
      statusCode: 429,
      error: "Too Many Requests",
      message: "Слишком много попыток",
    });

    const anotherIp = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress: "198.51.100.92",
      payload: { email: "a".repeat(255), password: "WrongPass123" },
    });
    assert.equal(anotherIp.statusCode, 400);
  } finally {
    await app.close();
  }
});

test("login rate limit remains shared for parallel requests from the same IP", async () => {
  const app = createApp(services, { logger: false });
  app.register(authRoutes);
  const remoteAddress = "198.51.100.95";
  try {
    const responses = await Promise.all(Array.from({ length: 12 }, (_, attempt) => app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress,
      payload: { email: `parallel-${attempt}@example.com`, password: "WrongPass123" },
    })));
    assert.equal(responses.filter(response => response.statusCode !== 429).length, 10);
    assert.equal(responses.filter(response => response.statusCode === 429).length, 2);
  } finally {
    await app.close();
  }
});

test("auth routes fail closed with 503 when rate-limit storage fails", async () => {
  const app = createApp(services, { logger: false });
  const failingStore: RateLimitStore = {
    consume: async () => { throw new Error("storage unavailable"); },
  };
  app.register(authRoutes, { rateLimitStore: failingStore });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress: "198.51.100.96",
      payload: { email: "a".repeat(255), password: "x".repeat(129) },
    });
    assert.equal(response.statusCode, 503);
    assert.deepEqual(response.json(), { error: "Сервис временно недоступен" });
  } finally {
    await app.close();
  }
});

test("verification and password recovery limits enforce their per-IP thresholds", async () => {
  const app = createApp(services, { logger: false });
  app.register(authRoutes);
  try {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/auth/verify-email",
        remoteAddress: "198.51.100.97",
        payload: { token: "invalid" },
      });
      assert.equal(response.statusCode, 400);
    }
    const verificationLimited = await app.inject({
      method: "POST",
      url: "/api/auth/verify-email",
      remoteAddress: "198.51.100.97",
      payload: { token: "invalid" },
    });
    assert.equal(verificationLimited.statusCode, 429);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/auth/forgot-password",
        remoteAddress: "198.51.100.98",
        payload: { email: `unknown-${attempt}@example.com` },
      });
      assert.notEqual(response.statusCode, 429);
    }
    const forgotLimited = await app.inject({
      method: "POST",
      url: "/api/auth/forgot-password",
      remoteAddress: "198.51.100.98",
      payload: { email: "unknown@example.com" },
    });
    assert.equal(forgotLimited.statusCode, 429);

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/auth/reset-password",
        remoteAddress: "198.51.100.99",
        payload: { token: "invalid", password: "NewOwnerPass789" },
      });
      assert.equal(response.statusCode, 400);
    }
    const resetLimited = await app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      remoteAddress: "198.51.100.99",
      payload: { token: "invalid", password: "NewOwnerPass789" },
    });
    assert.equal(resetLimited.statusCode, 429);
  } finally {
    await app.close();
  }
});

test("verification resend accepts ordinary email addresses and rejects whitespace", async () => {
  const app = createApp(services, { logger: false });
  app.register(authRoutes);
  try {
    const valid = await app.inject({
      method: "POST",
      url: "/api/auth/resend-verification",
      remoteAddress: "198.51.100.93",
      payload: { email: "sales@example.com" },
    });
    assert.equal(valid.statusCode, 202);
    assert.equal(valid.json().ok, true);

    const invalid = await app.inject({
      method: "POST",
      url: "/api/auth/resend-verification",
      remoteAddress: "198.51.100.94",
      payload: { email: "sales team@example.com" },
    });
    assert.equal(invalid.statusCode, 400);
  } finally {
    await app.close();
  }
});

test("verification resend rate limit returns 429 after three requests from one IP", async () => {
  const app = createApp(services, { logger: false });
  app.register(authRoutes);
  const remoteAddress = "198.51.100.92";
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/auth/resend-verification",
        remoteAddress,
        payload: { email: "missing-resend@example.com" },
      });
      assert.notEqual(response.statusCode, 429);
    }

    const limited = await app.inject({
      method: "POST",
      url: "/api/auth/resend-verification",
      remoteAddress,
      payload: { email: "missing-resend@example.com" },
    });
    assert.equal(limited.statusCode, 429);
  } finally {
    await app.close();
  }
});

test("forgot-password keeps SMTP failures generic and does not claim delivery", async () => {
  const userModel = prisma.user;
  const resetTokenModel = prisma.passwordResetToken;
  const originalUserFindUnique = Object.getOwnPropertyDescriptor(userModel, "findUnique");
  const originalResetTokenFindFirst = Object.getOwnPropertyDescriptor(resetTokenModel, "findFirst");
  const originalResetTokenCreate = Object.getOwnPropertyDescriptor(resetTokenModel, "create");
  const originalResetTokenDeleteMany = Object.getOwnPropertyDescriptor(resetTokenModel, "deleteMany");
  if (!originalUserFindUnique || !originalResetTokenFindFirst || !originalResetTokenCreate || !originalResetTokenDeleteMany) {
    throw new Error("Could not capture Prisma methods for the SMTP failure test");
  }

  let deliveredToken = "";
  let deletedTokenRecordId = "";
  let finishCleanup: (() => void) | undefined;
  const cleanupFinished = new Promise<void>(resolve => { finishCleanup = resolve; });
  Object.defineProperty(userModel, "findUnique", {
    ...originalUserFindUnique,
    value: async () => ({ id: "smtp-failure-test-user", email: "smtp-failure@example.com" }),
  });
  Object.defineProperty(resetTokenModel, "findFirst", {
    ...originalResetTokenFindFirst,
    value: async () => null,
  });
  Object.defineProperty(resetTokenModel, "create", {
    ...originalResetTokenCreate,
    value: async () => ({ id: "smtp-failure-test-token" }),
  });
  Object.defineProperty(resetTokenModel, "deleteMany", {
    ...originalResetTokenDeleteMany,
    value: async ({ where }: { where: { id: string } }) => {
      deletedTokenRecordId = where.id;
      finishCleanup?.();
      return { count: 1 };
    },
  });

  const app = createApp(services, { logger: false });
  app.register(authRoutes, {
    sendPasswordResetEmail: async (_to, token) => {
      deliveredToken = token;
      throw new Error("SMTP delivery failed");
    },
  });

  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/forgot-password",
      remoteAddress: "198.51.100.96",
      payload: { email: "smtp-failure@example.com" },
    });
    await cleanupFinished;

    assert.equal(response.statusCode, 202);
    assert.deepEqual(response.json(), {
      message: "Если аккаунт существует, запрос принят. Этот ответ не подтверждает доставку письма.",
    });
    assert.match(deliveredToken, /^[a-f0-9]{64}$/);
    assert.equal(JSON.stringify(response.json()).includes(deliveredToken), false);
    assert.equal(deletedTokenRecordId, "smtp-failure-test-token");
  } finally {
    await app.close();
    Object.defineProperty(userModel, "findUnique", originalUserFindUnique);
    Object.defineProperty(resetTokenModel, "findFirst", originalResetTokenFindFirst);
    Object.defineProperty(resetTokenModel, "create", originalResetTokenCreate);
    Object.defineProperty(resetTokenModel, "deleteMany", originalResetTokenDeleteMany);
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
