import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { findSession, prisma } from "../lib/auth";
import { isAdminEmail } from "../lib/admin-auth";

const COOKIE = "esim_session";

async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  const token = (request as any).cookies?.[COOKIE];
  if (!token) {
    await reply.code(401).send({ error: "Не авторизован" });
    return null;
  }
  const session = await findSession(token);
  if (!session || session.expiresAt <= new Date()) {
    await reply.code(401).send({ error: "Не авторизован" });
    return null;
  }
  if (!isAdminEmail(session.user.email)) {
    await reply.code(403).send({ error: "Недостаточно прав" });
    return null;
  }
  reply.header("Cache-Control", "no-store, private");
  return session.user;
}

export async function adminReconciliationRoutes(app: FastifyInstance) {
  app.get("/api/admin/reconciliation", async (request, reply) => {
    const actor = await requireAdmin(request, reply);
    if (!actor) return;

    const staleBefore = new Date(Date.now() - 5 * 60 * 1000);
    const [uncertainPayments, pallyEvents, foxEvents, fulfillmentOrders] = await Promise.all([
      prisma.payment.findMany({
        where: {
          OR: [
            { status: "BILL_CREATE_UNKNOWN" },
            { order: { is: { status: "payment_review" } } },
          ],
        },
        orderBy: { updatedAt: "desc" },
        take: 100,
        select: {
          id: true, orderId: true, status: true, amount: true, currency: true,
          pallyBillId: true, pallyTransactionId: true, updatedAt: true,
          order: { select: { status: true, productName: true, user: { select: { email: true } } } },
        },
      }),
      prisma.pallyWebhookEvent.findMany({
        where: { verificationStatus: { in: ["REJECTED", "PROCESSING_ERROR"] } },
        orderBy: { receivedAt: "desc" },
        take: 100,
        select: { id: true, orderId: true, transactionId: true, callbackStatus: true, verificationStatus: true, reason: true, receivedAt: true },
      }),
      prisma.foxReloadWebhookEvent.findMany({
        where: {
          OR: [
            { status: { in: ["FAILED", "REVIEW"] } },
            { status: "PROCESSING", processingStartedAt: { lt: staleBefore } },
          ],
        },
        orderBy: { receivedAt: "desc" },
        take: 100,
        select: { id: true, type: true, remoteOrderId: true, status: true, receivedAt: true, processingStartedAt: true, lastError: true },
      }),
      prisma.order.findMany({
        where: { fulfillmentStatus: { in: ["REVIEW", "FAILED", "PROCESSING_ERROR"] } },
        orderBy: { fulfillmentUpdatedAt: "desc" },
        take: 100,
        select: {
          id: true, status: true, fulfillmentStatus: true, fulfillmentError: true,
          fulfillmentUpdatedAt: true, createdAt: true, productName: true,
          payment: { select: { status: true, amount: true, currency: true } },
          user: { select: { email: true } },
        },
      }),
    ]);

    const items = [
      ...uncertainPayments.map(item => ({
        id: item.id, kind: "PALLY_PAYMENT", severity: "HIGH",
        status: item.status, reference: item.orderId,
        customerEmail: item.order.user.email, productName: item.order.productName,
        amount: item.amount.toString(), currency: item.currency,
        detail: item.pallyBillId ? "Bill ID сохранён; требуется сверка статуса у Pally" : "Результат создания счёта неизвестен; не повторять оплату автоматически",
        createdAt: item.updatedAt,
      })),
      ...pallyEvents.map(item => ({
        id: item.id, kind: "PALLY_CALLBACK", severity: "HIGH",
        status: item.verificationStatus, reference: item.orderId || item.transactionId || item.id,
        customerEmail: null, productName: null, amount: null, currency: null,
        detail: item.reason || item.callbackStatus || "Callback требует проверки",
        createdAt: item.receivedAt,
      })),
      ...foxEvents.map(item => ({
        id: item.id, kind: "FOXRELOAD_WEBHOOK", severity: "MEDIUM",
        status: item.status, reference: item.remoteOrderId || item.id,
        customerEmail: null, productName: item.type, amount: null, currency: null,
        detail: item.lastError || (item.status === "PROCESSING" ? "Обработка не обновлялась более 5 минут" : "Событие требует проверки"),
        createdAt: item.receivedAt,
      })),
      ...fulfillmentOrders.map(item => ({
        id: item.id, kind: "FULFILLMENT", severity: "HIGH",
        status: item.fulfillmentStatus, reference: item.id,
        customerEmail: item.user.email, productName: item.productName,
        amount: item.payment?.amount.toString() ?? null, currency: item.payment?.currency ?? null,
        detail: item.fulfillmentError || "Выдача заказа требует ручной проверки",
        createdAt: item.fulfillmentUpdatedAt || item.createdAt,
      })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return {
      checkedAt: new Date().toISOString(),
      readOnly: true,
      counts: {
        total: items.length,
        pallyPayments: uncertainPayments.length,
        pallyCallbacks: pallyEvents.length,
        foxreloadWebhooks: foxEvents.length,
        fulfillment: fulfillmentOrders.length,
      },
      items: items.slice(0, 250).map(item => ({ ...item, createdAt: item.createdAt.toISOString() })),
      note: "Очередь только выявляет случаи для ручной сверки. Повторные платежи, закупки, callback и выдача eSIM отсюда не запускаются.",
    };
  });
}
