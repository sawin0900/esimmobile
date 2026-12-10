import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../src/app";
import { adminPaymentProviderRoutes } from "../src/routes/admin-payment-providers";
import { findSession, prisma } from "../src/lib/auth";

test("admin can persist a disabled provider and an audit event while provider credentials are absent", async () => {
  let savedSettings: Record<string, unknown> | null = null;
  const auditEvents: Array<Record<string, any>> = [];
  const tx = {
    paymentProviderSettings: {
      upsert: async ({ create, update }: { create: Record<string, unknown>; update: Record<string, unknown> }) => {
        savedSettings = savedSettings
          ? { ...savedSettings, ...update, updatedAt: new Date() }
          : { ...create, updatedAt: new Date() };
        return savedSettings;
      },
    },
    adminAuditLog: {
      create: async ({ data }: { data: Record<string, any> }) => {
        auditEvents.push(data);
        return data;
      },
    },
  };
  const prismaMock = {
    paymentProviderSettings: {
      findUnique: async () => savedSettings,
    },
    $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
  } as unknown as typeof prisma;

  const dependencies = {
    prisma: prismaMock,
    findSession: (async (token: string) => token === "test-admin-session"
      ? { expiresAt: new Date(Date.now() + 60_000), user: { email: "support@esimmobile.ru" } }
      : null) as typeof findSession,
    isAdminEmail: (email: string) => email === "support@esimmobile.ru",
    isPallyConfigured: () => false,
    isEnotConfigured: () => false,
    isEnotWebhookConfigured: () => false,
  };

  const app = createApp(undefined, { logger: false });
  app.register(adminPaymentProviderRoutes, dependencies);
  try {
    const response = await app.inject({
      method: "PUT",
      url: "/api/admin/payment-providers",
      headers: { origin: "https://esimmobile.ru", cookie: "esim_session=test-admin-session" },
      payload: { provider: "PALLY", enabled: false },
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      saved: true,
      provider: "PALLY",
      enabled: false,
      checkoutEnabled: false,
    });
    const persistedSettings = savedSettings as Record<string, unknown> | null;
    assert.ok(persistedSettings);
    assert.equal(persistedSettings.pallyEnabled, false);
    assert.equal(persistedSettings.enotEnabled, false);
    assert.equal(auditEvents.length, 1);
    assert.equal(auditEvents[0].action, "PAYMENT_PROVIDER_TOGGLE_UPDATED");
    assert.equal(auditEvents[0].entityId, "PALLY");
    assert.equal(auditEvents[0].details.enabled, false);
    assert.equal(auditEvents[0].details.checkoutRemainsEnvironmentGated, true);

    const blockedEnable = await app.inject({
      method: "PUT",
      url: "/api/admin/payment-providers",
      headers: { origin: "https://esimmobile.ru", cookie: "esim_session=test-admin-session" },
      payload: { provider: "PALLY", enabled: true },
    });
    assert.equal(blockedEnable.statusCode, 409);
    assert.equal(auditEvents.length, 1);
  } finally {
    await app.close();
  }
});
