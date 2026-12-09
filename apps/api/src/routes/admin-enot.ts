import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/auth";
import { findSession } from "../lib/auth";
import { isAdminEmail } from "../lib/admin-auth";
import { getEnotPaymentTariffs, isEnotConfigured, isEnotWebhookConfigured } from "../services/enot";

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

function enabledServices(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function publicMethod(tariff: Record<string, unknown>, enabled: string[]) {
  const service = typeof tariff.service === "string" ? tariff.service : "";
  return {
    service,
    label: typeof tariff.service_label === "string" ? tariff.service_label : service,
    currency: typeof tariff.currency === "string" ? tariff.currency : "",
    status: typeof tariff.status === "string" ? tariff.status : "unknown",
    percent: tariff.percent ?? null,
    fix: tariff.fix ?? null,
    minAmount: tariff.min_sum ?? null,
    maxAmount: tariff.max_sum ?? null,
    shopPercent: tariff.shop_percent ?? null,
    userPercent: tariff.user_percent ?? null,
    enabled: enabled.includes(service) && tariff.status === "enabled" && tariff.currency === "RUB",
  };
}

export async function adminEnotRoutes(app: FastifyInstance) {
  app.get("/api/admin/enot/payment-methods", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    const saved = await prisma.enotPaymentSettings.findUnique({ where: { id: "default" } });
    const enabled = enabledServices(saved?.enabledServices);
    if (!isEnotConfigured()) {
      return {
        configured: false,
        webhookConfigured: isEnotWebhookConfigured(),
        checkoutEnabled: false,
        enabledServices: enabled,
        methods: [],
        message: "Добавьте ENOT_SHOP_ID и ENOT_API_KEY в серверное окружение, чтобы загрузить доступные способы оплаты.",
      };
    }
    try {
      const tariffs = await getEnotPaymentTariffs();
      const methods = tariffs
        .filter(tariff => typeof tariff.service === "string" && tariff.currency === "RUB")
        .map(tariff => publicMethod(tariff, enabled));
      return {
        configured: true,
        webhookConfigured: isEnotWebhookConfigured(),
        checkoutEnabled: false,
        enabledServices: enabled,
        methods,
        note: "В списке показаны тарифы ENOT в RUB. Для оплаты доступны только тарифы со статусом enabled.",
      };
    } catch (error) {
      request.log.error({ err: error }, "Failed to load ENOT payment tariffs");
      return reply.code(502).send({ error: "Не удалось получить тарифы ENOT. Проверьте настройки кассы и повторите попытку." });
    }
  });

  app.put("/api/admin/enot/payment-methods", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!isEnotConfigured()) return reply.code(503).send({ error: "Сначала настройте ENOT_SHOP_ID и ENOT_API_KEY на сервере." });
    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body)
      ? request.body as Record<string, unknown> : {};
    if (!Array.isArray(body.enabledServices) || body.enabledServices.length > 50 ||
        body.enabledServices.some(item => typeof item !== "string" || item.length > 64)) {
      return reply.code(400).send({ error: "Некорректный список способов оплаты." });
    }
    const requested = [...new Set(body.enabledServices as string[])];
    let tariffs: Record<string, unknown>[];
    try { tariffs = await getEnotPaymentTariffs(); }
    catch (error) {
      request.log.error({ err: error }, "Failed to validate ENOT payment methods");
      return reply.code(502).send({ error: "Не удалось проверить доступные тарифы ENOT." });
    }
    const allowed = new Set(tariffs
      .filter(tariff => tariff.status === "enabled" && tariff.currency === "RUB" && typeof tariff.service === "string")
      .map(tariff => tariff.service as string));
    if (requested.some(service => !allowed.has(service))) {
      return reply.code(400).send({ error: "Можно включать только способы со статусом enabled и валютой RUB в тарифах ENOT." });
    }
    const previous = await prisma.enotPaymentSettings.findUnique({ where: { id: "default" } });
    const saved = await prisma.$transaction(async tx => {
      const settings = await tx.enotPaymentSettings.upsert({
        where: { id: "default" },
        create: { id: "default", enabledServices: requested, updatedByEmail: admin.email },
        update: { enabledServices: requested, updatedByEmail: admin.email },
      });
      await tx.adminAuditLog.create({
        data: {
          actorEmail: admin.email,
          action: "ENOT_PAYMENT_METHODS_UPDATED",
          entityType: "ENOT_PAYMENT_SETTINGS",
          entityId: "default",
          details: {
            previousEnabledServices: enabledServices(previous?.enabledServices),
            enabledServices: requested,
          },
        },
      });
      return settings;
    });
    return { saved: true, enabledServices: enabledServices(saved.enabledServices) };
  });
}
