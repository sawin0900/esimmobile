import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { findSession, prisma } from "../lib/auth";
import { isAdminEmail } from "../lib/admin-auth";
import { isEnotConfigured, isEnotWebhookConfigured } from "../services/enot";
import { isPallyConfigured } from "../services/pally";

const COOKIE = "esim_session";

async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  const token = (request as any).cookies?.[COOKIE];
  if (!token) { await reply.code(401).send({ error: "Не авторизован" }); return null; }
  const session = await findSession(token);
  if (!session || session.expiresAt <= new Date()) { await reply.code(401).send({ error: "Не авторизован" }); return null; }
  if (!isAdminEmail(session.user.email)) { await reply.code(403).send({ error: "Недостаточно прав" }); return null; }
  reply.header("Cache-Control", "no-store, private");
  return session.user;
}

export async function adminPaymentProviderRoutes(app: FastifyInstance) {
  app.get("/api/admin/payment-providers", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    const saved = await prisma.paymentProviderSettings.findUnique({ where: { id: "default" } });
    const pallyConfigured = isPallyConfigured();
    const enotConfigured = isEnotConfigured();
    const enotWebhookConfigured = isEnotWebhookConfigured();
    const enotReady = enotConfigured && enotWebhookConfigured;
    const pallyCheckoutEnabled = process.env.PALLY_CHECKOUT_ENABLED === "true";
    const enotCheckoutEnabled = process.env.ENOT_CHECKOUT_ENABLED === "true";
    return {
      updatedAt: saved?.updatedAt ?? null,
      updatedByEmail: saved?.updatedByEmail ?? null,
      providers: [
        {
          id: "PALLY",
          name: "Pally",
          configured: pallyConfigured,
          webhookConfigured: Boolean(process.env.PALLY_API_TOKEN),
          enabled: Boolean(saved?.pallyEnabled),
          checkoutEnabled: pallyCheckoutEnabled,
          effective: Boolean(saved?.pallyEnabled) && pallyConfigured && pallyCheckoutEnabled,
          canEnable: pallyConfigured || Boolean(saved?.pallyEnabled),
          blockedReason: pallyConfigured ? null : "Добавьте PALLY_SHOP_ID и PALLY_API_TOKEN в серверное окружение.",
        },
        {
          id: "ENOT",
          name: "ENOT",
          configured: enotConfigured,
          webhookConfigured: enotWebhookConfigured,
          enabled: Boolean(saved?.enotEnabled),
          checkoutEnabled: enotCheckoutEnabled,
          effective: Boolean(saved?.enotEnabled) && enotConfigured && enotCheckoutEnabled,
          canEnable: enotReady || Boolean(saved?.enotEnabled),
          blockedReason: !enotConfigured ? "Добавьте ENOT_SHOP_ID и ENOT_API_KEY в серверное окружение." : !enotWebhookConfigured ? "Добавьте ENOT_WEBHOOK_SECRET в серверное окружение для проверки уведомлений." : null,
        },
      ],
      note: "Переключатели разрешают провайдер для будущего checkout, но не заменяют отдельный серверный флаг checkout.",
    };
  });

  app.put("/api/admin/payment-providers", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body)
      ? request.body as Record<string, unknown> : {};
    const provider = body.provider;
    const enabled = body.enabled;
    if ((provider !== "PALLY" && provider !== "ENOT") || typeof enabled !== "boolean") {
      return reply.code(400).send({ error: "Укажите провайдера PALLY или ENOT и логическое значение enabled." });
    }
    const configured = provider === "PALLY" ? isPallyConfigured() : isEnotConfigured() && isEnotWebhookConfigured();
    if (enabled && !configured) {
      return reply.code(409).send({ error: provider === "PALLY"
        ? "Pally не настроен. Сначала добавьте серверные PALLY_SHOP_ID и PALLY_API_TOKEN."
        : "ENOT не готов. Проверьте ENOT_SHOP_ID, ENOT_API_KEY и ENOT_WEBHOOK_SECRET в серверном окружении." });
    }
    const previous = await prisma.paymentProviderSettings.findUnique({ where: { id: "default" } });
    const saved = await prisma.$transaction(async tx => {
      const settings = await tx.paymentProviderSettings.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          pallyEnabled: provider === "PALLY" ? enabled : false,
          enotEnabled: provider === "ENOT" ? enabled : false,
          updatedByEmail: admin.email,
        },
        update: {
          ...(provider === "PALLY" ? { pallyEnabled: enabled } : { enotEnabled: enabled }),
          updatedByEmail: admin.email,
        },
      });
      await tx.adminAuditLog.create({
        data: {
          actorEmail: admin.email,
          action: "PAYMENT_PROVIDER_TOGGLE_UPDATED",
          entityType: "PAYMENT_PROVIDER_SETTINGS",
          entityId: provider,
          details: {
            provider,
            previousEnabled: provider === "PALLY" ? Boolean(previous?.pallyEnabled) : Boolean(previous?.enotEnabled),
            enabled,
            checkoutRemainsEnvironmentGated: true,
          },
        },
      });
      return settings;
    });
    return {
      saved: true,
      provider,
      enabled: provider === "PALLY" ? saved.pallyEnabled : saved.enotEnabled,
      checkoutEnabled: provider === "PALLY"
        ? process.env.PALLY_CHECKOUT_ENABLED === "true"
        : process.env.ENOT_CHECKOUT_ENABLED === "true",
    };
  });
}
