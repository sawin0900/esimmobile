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
        where: { verificationStatus: { in: ["REJECTED", "PROCESSING_ERROR", "REFUND_REVIEW"] } },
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


const REVIEW_KINDS = ["PALLY_PAYMENT", "PALLY_CALLBACK", "FOXRELOAD_WEBHOOK", "FULFILLMENT"] as const;
const REVIEW_DECISIONS = ["CONFIRMED_RESOLVED", "NEEDS_PROVIDER_CHECK", "NO_ACTION"] as const;

export async function adminReconciliationReviewRoutes(app: FastifyInstance) {
  app.get("/api/admin/reconciliation/reviews", async (request, reply) => {
    const actor = await requireAdmin(request, reply);
    if (!actor) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const sourceKind = typeof query.sourceKind === "string" ? query.sourceKind : "";
    const sourceId = typeof query.sourceId === "string" ? query.sourceId : "";
    if (!REVIEW_KINDS.includes(sourceKind as typeof REVIEW_KINDS[number]) || !sourceId || sourceId.length > 200) {
      return reply.code(400).send({ error: "Укажите корректный тип и ID случая" });
    }
    const items = await prisma.reconciliationReview.findMany({
      where: { sourceKind, sourceId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, sourceStatus: true, decision: true, notes: true, actorEmail: true, createdAt: true },
    });
    return { items: items.map(item => ({ ...item, createdAt: item.createdAt.toISOString() })) };
  });

  app.post("/api/admin/reconciliation/reviews", async (request, reply) => {
    const actor = await requireAdmin(request, reply);
    if (!actor) return;
    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body)
      ? request.body as Record<string, unknown> : {};
    const sourceKind = typeof body.sourceKind === "string" ? body.sourceKind : "";
    const sourceId = typeof body.sourceId === "string" ? body.sourceId.trim() : "";
    const decision = typeof body.decision === "string" ? body.decision : "";
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
    if (!REVIEW_KINDS.includes(sourceKind as typeof REVIEW_KINDS[number]) ||
        !sourceId || sourceId.length > 200 ||
        !REVIEW_DECISIONS.includes(decision as typeof REVIEW_DECISIONS[number]) ||
        notes.length < 5 || notes.length > 2000 ||
        body.confirmation !== "CONFIRM REVIEW") {
      return reply.code(400).send({ error: "Проверьте тип случая, решение, заметку и подтверждение CONFIRM REVIEW" });
    }

    let sourceStatus: string | null = null;
    switch (sourceKind) {
      case "PALLY_PAYMENT": {
        const source = await prisma.payment.findUnique({ where: { id: sourceId }, select: { status: true } });
        sourceStatus = source?.status ?? null;
        break;
      }
      case "PALLY_CALLBACK": {
        const source = await prisma.pallyWebhookEvent.findUnique({ where: { id: sourceId }, select: { verificationStatus: true } });
        sourceStatus = source?.verificationStatus ?? null;
        break;
      }
      case "FOXRELOAD_WEBHOOK": {
        const source = await prisma.foxReloadWebhookEvent.findUnique({ where: { id: sourceId }, select: { status: true } });
        sourceStatus = source?.status ?? null;
        break;
      }
      case "FULFILLMENT": {
        const source = await prisma.order.findUnique({ where: { id: sourceId }, select: { fulfillmentStatus: true } });
        sourceStatus = source?.fulfillmentStatus ?? null;
        break;
      }
    }
    if (!sourceStatus) return reply.code(404).send({ error: "Исходный случай не найден" });

    const saved = await prisma.$transaction(async tx => {
      const review = await tx.reconciliationReview.create({
        data: { sourceKind, sourceId, sourceStatus, decision, notes, actorEmail: actor.email },
      });
      await tx.adminAuditLog.create({
        data: {
          actorEmail: actor.email,
          action: "RECONCILIATION_REVIEW_RECORDED",
          entityType: "RECONCILIATION_REVIEW",
          entityId: review.id,
          details: { sourceKind, sourceId, sourceStatus, decision },
        },
      });
      return review;
    });
    return reply.code(201).send({
      item: { ...saved, createdAt: saved.createdAt.toISOString() },
      immutable: true,
      operationalActionsTriggered: false,
    });
  });
}
