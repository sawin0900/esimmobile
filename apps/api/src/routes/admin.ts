import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { prisma, findSession } from "../lib/auth";
import { isAdminEmail } from "../lib/admin-auth";
import * as foxreload from "../services/foxreload";
import { isPallyConfigured } from "../services/pally";
import { applyRetailPricing } from "../lib/retail-pricing";
import { extractCatalogItems, filterCatalogProducts } from "../lib/catalog";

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

function pagination(query: Record<string, unknown>) {
  const pageValue = Number(query.page ?? 1);
  const limitValue = Number(query.limit ?? 25);
  const page = Number.isSafeInteger(pageValue) ? Math.min(100000, Math.max(1, pageValue)) : 1;
  const limit = Number.isSafeInteger(limitValue) ? Math.min(100, Math.max(1, limitValue)) : 25;
  return { page, limit, skip: (page - 1) * limit };
}

export async function adminRoutes(app: FastifyInstance) {
  app.get("/api/admin/me", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    return { id: user.id, email: user.email, name: user.name, role: "ADMIN" };
  });

  app.get("/api/admin/overview", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const [
      users,
      orders,
      payments,
      esims,
      paid,
      paidOrderTotals,
      orderStatuses,
      paymentStatuses,
      fulfillmentStatuses,
      recentOrders,
      recentPayments,
      failedWebhooks,
      pendingWebhooks,
      rejectedPallyWebhooks,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.order.count(),
      prisma.payment.count(),
      prisma.esim.count(),
      prisma.payment.aggregate({ where: { status: "PAID" }, _sum: { amount: true } }),
      prisma.order.aggregate({ where: { payment: { is: { status: "PAID" } } }, _sum: { total: true, supplierCost: true }, _count: { _all: true, supplierCost: true } }),
      prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.payment.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.order.groupBy({ by: ["fulfillmentStatus"], _count: { _all: true } }),
      prisma.order.findMany({
        take: 8, orderBy: { createdAt: "desc" },
        select: { id: true, status: true, total: true, productName: true, createdAt: true, user: { select: { email: true } }, payment: { select: { status: true } } },
      }),
      prisma.payment.findMany({
        take: 8, orderBy: { createdAt: "desc" },
        select: { id: true, status: true, amount: true, currency: true, createdAt: true, order: { select: { id: true, productName: true, user: { select: { email: true } } } } },
      }),
      prisma.foxReloadWebhookEvent.count({ where: { status: { in: ["FAILED", "REVIEW"] } } }),
      prisma.foxReloadWebhookEvent.count({ where: { status: { in: ["RECEIVED", "PROCESSING"] } } }),
      prisma.pallyWebhookEvent.count({ where: { verificationStatus: { in: ["REJECTED", "PROCESSING_ERROR"] } } }),
    ]);
    return {
      totals: {
        users, orders, payments, esims,
        paidAmount: paid._sum.amount?.toString() ?? "0",
        supplierCostEstimate: paidOrderTotals._sum.supplierCost?.toString() ?? "0",
        grossProfitEstimate: (Number(paidOrderTotals._sum.total ?? 0) - Number(paidOrderTotals._sum.supplierCost ?? 0)).toFixed(2),
        paidOrdersWithoutCostSnapshot: paidOrderTotals._count._all - paidOrderTotals._count.supplierCost,
      },
      orderStatuses: orderStatuses.map(x => ({ status: x.status, count: x._count._all })),
      paymentStatuses: paymentStatuses.map(x => ({ status: x.status, count: x._count._all })),
      fulfillmentStatuses: fulfillmentStatuses.map(x => ({ status: x.fulfillmentStatus, count: x._count._all })),
      webhookEvents: { foxreload: { failed: failedWebhooks, pending: pendingWebhooks }, pally: { rejected: rejectedPallyWebhooks } },
      recentOrders: recentOrders.map(x => ({ ...x, total: x.total?.toString() ?? null })),
      recentPayments: recentPayments.map(x => ({ ...x, amount: x.amount.toString() })),
      integrations: {
        foxreload: { configured: foxreload.isConfigured(), webhookSecretConfigured: Boolean(process.env.FOXRELOAD_WEBHOOK_SECRET) },
        pally: { configured: isPallyConfigured(), checkoutEnabled: process.env.PALLY_CHECKOUT_ENABLED === "true", webhookTokenConfigured: Boolean(process.env.PALLY_API_TOKEN) },
        email: { smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) },
        esimEncryption: { configured: /^[a-f0-9]{64}$/i.test(process.env.ESIM_ENCRYPTION_KEY || "") },
        fulfillmentWorker: { tokenConfigured: Boolean(process.env.FULFILLMENT_WORKER_TOKEN) },
      },
    };
  });

  app.get("/api/admin/orders", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pagination(query);
    const status = typeof query.status === "string" && query.status.length <= 40 ? query.status : undefined;
    const where = status ? { status } : {};
    const [total, items] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where, skip, take: limit, orderBy: { createdAt: "desc" },
        select: {
          id: true, status: true, total: true, supplierCost: true, retailMarkupPercent: true, productId: true, productName: true, quantity: true,
          foxReloadOrderId: true, fulfillmentStatus: true, fulfillmentError: true, fulfillmentUpdatedAt: true, createdAt: true,
          user: { select: { id: true, email: true, name: true } },
          payment: { select: { id: true, provider: true, status: true, amount: true, currency: true, pallyBillId: true, pallyTransactionId: true, paidAt: true } },
          _count: { select: { esims: true } },
        },
      }),
    ]);
    return { items: items.map(x => ({ ...x, total: x.total?.toString() ?? null, supplierCost: x.supplierCost?.toString() ?? null, retailMarkupPercent: x.retailMarkupPercent?.toString() ?? null, payment: x.payment ? { ...x.payment, amount: x.payment.amount.toString() } : null })), page, limit, total };
  });

  app.get("/api/admin/payments", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pagination(query);
    const status = typeof query.status === "string" && query.status.length <= 40 ? query.status : undefined;
    const where = status ? { status } : {};
    const [total, items] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where, skip, take: limit, orderBy: { createdAt: "desc" },
        select: {
          id: true, orderId: true, provider: true, status: true, amount: true, currency: true,
          pallyBillId: true, pallyPaymentUrl: true, pallyTransactionId: true, paidAt: true, createdAt: true, updatedAt: true,
          order: { select: { productName: true, user: { select: { email: true } } } },
        },
      }),
    ]);
    return { items: items.map(x => ({ ...x, amount: x.amount.toString() })), page, limit, total };
  });

  app.get("/api/admin/users", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pagination(query);
    const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
    const where = search ? { OR: [{ email: { contains: search, mode: "insensitive" as const } }, { name: { contains: search, mode: "insensitive" as const } }] } : {};
    const [total, items] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where, skip, take: limit, orderBy: { createdAt: "desc" },
        select: { id: true, email: true, name: true, createdAt: true, agreedAt: true, _count: { select: { orders: true } } },
      }),
    ]);
    return { items, page, limit, total };
  });

  app.get("/api/admin/esims", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pagination(query);
    const [total, items] = await Promise.all([
      prisma.esim.count(),
      prisma.esim.findMany({
        skip, take: limit, orderBy: { createdAt: "desc" },
        select: {
          id: true, orderId: true, remoteItemId: true, status: true, createdAt: true,
          order: { select: { productName: true, user: { select: { email: true } } } },
        },
      }),
    ]);
    return { items, page, limit, total };
  });

  app.get("/api/admin/webhooks/foxreload", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pagination(query);
    const [total, items] = await Promise.all([
      prisma.foxReloadWebhookEvent.count(),
      prisma.foxReloadWebhookEvent.findMany({
        skip, take: limit, orderBy: { receivedAt: "desc" },
        select: { id: true, type: true, remoteOrderId: true, idempotencyKey: true, receivedAt: true, status: true, processedAt: true, processingStartedAt: true, lastError: true },
      }),
    ]);
    return { items, page, limit, total };
  });

  app.get("/api/admin/webhooks/pally", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pagination(query);
    const [total, items] = await Promise.all([
      prisma.pallyWebhookEvent.count(),
      prisma.pallyWebhookEvent.findMany({
        skip, take: limit, orderBy: { receivedAt: "desc" },
        select: { id: true, orderId: true, transactionId: true, callbackStatus: true, verificationStatus: true, reason: true, receivedAt: true, processedAt: true, payload: true },
      }),
    ]);
    return { items, page, limit, total };
  });

  app.get("/api/admin/catalog", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    try {
      const raw = await foxreload.getAllEsimProducts();
      const all = extractCatalogItems(raw);
      const filtered = filterCatalogProducts(all);
      const items = filtered.products.map(product => applyRetailPricing(product));
      return {
        items,
        total: items.length,
        fetched: all.length,
        excluded: filtered.excluded,
        duplicatesRemoved: filtered.duplicatesRemoved,
        providerConfigured: foxreload.isConfigured(),
        note: "Только чтение каталога поставщика. Заказы и списания не выполняются.",
      };
    } catch (error) {
      request.log.error({ err: error }, "Admin catalog inspection failed");
      return reply.code(503).send({ error: "Не удалось получить каталог поставщика" });
    }
  });
}
