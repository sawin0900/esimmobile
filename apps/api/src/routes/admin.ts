import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { prisma, findSession } from "../lib/auth";
import { isAdminEmail } from "../lib/admin-auth";
import * as foxreload from "../services/foxreload";
import { isPallyConfigured, getPallyPaymentStatus } from "../services/pally";
import { isEnotConfigured, isEnotWebhookConfigured } from "../services/enot";
import { applyRetailPricing, getRecommendedMarkup, calculateRecommendedRetailPrice, calculatePaymentAwarePrice } from "../lib/retail-pricing";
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
    const salesFrom = new Date();
    salesFrom.setUTCHours(0, 0, 0, 0);
    salesFrom.setUTCDate(salesFrom.getUTCDate() - 29);
    const [
      users,
      orders,
      payments,
      esims,
      paid,
      salesPayments,
      paidOrderTotals,
      paidOrdersWithoutCostSnapshot,
      orderStatuses,
      paymentStatuses,
      fulfillmentStatuses,
      popularProducts,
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
      prisma.payment.aggregate({ where: { status: "PAID", currency: "RUB" }, _sum: { amount: true } }),
      prisma.payment.findMany({
        where: { status: "PAID", currency: "RUB", paidAt: { gte: salesFrom } },
        select: { amount: true, paidAt: true },
        orderBy: { paidAt: "asc" },
        take: 10000,
      }),
      prisma.order.aggregate({ where: { payment: { is: { status: "PAID" } }, supplierCost: { not: null } }, _sum: { total: true, supplierCost: true } }),
      prisma.order.count({ where: { payment: { is: { status: "PAID" } }, supplierCost: null } }),
      prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.payment.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.order.groupBy({ by: ["fulfillmentStatus"], _count: { _all: true } }),
      prisma.order.groupBy({
        by: ["productName"],
        where: { productName: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { productName: "desc" } },
        take: 5,
      }),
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
    const salesByDate = new Map<string, { revenue: number; paidCount: number }>();
    for (const payment of salesPayments) {
      if (!payment.paidAt) continue;
      const dateKey = payment.paidAt.toISOString().slice(0, 10);
      const current = salesByDate.get(dateKey) ?? { revenue: 0, paidCount: 0 };
      current.revenue += Number(payment.amount);
      current.paidCount += 1;
      salesByDate.set(dateKey, current);
    }
    const salesTrend = Array.from({ length: 30 }, (_, index) => {
      const day = new Date(salesFrom);
      day.setUTCDate(day.getUTCDate() + index);
      const dateKey = day.toISOString().slice(0, 10);
      const totals = salesByDate.get(dateKey) ?? { revenue: 0, paidCount: 0 };
      return { date: dateKey, paidCount: totals.paidCount, revenue: totals.revenue.toFixed(2) };
    });
    return {
      totals: {
        users, orders, payments, esims,
        paidAmount: paid._sum.amount?.toString() ?? "0",
        supplierCostEstimate: paidOrderTotals._sum.supplierCost?.toString() ?? "0",
        grossProfitEstimate: paidOrderTotals._sum.total && paidOrderTotals._sum.supplierCost
          ? paidOrderTotals._sum.total.minus(paidOrderTotals._sum.supplierCost).toFixed(2)
          : "0.00",
        paidOrdersWithoutCostSnapshot,
      },
      orderStatuses: orderStatuses.map(x => ({ status: x.status, count: x._count._all })),
      paymentStatuses: paymentStatuses.map(x => ({ status: x.status, count: x._count._all })),
      fulfillmentStatuses: fulfillmentStatuses.map(x => ({ status: x.fulfillmentStatus, count: x._count._all })),
      popularProducts: popularProducts.map(x => ({ productName: x.productName, orderCount: x._count._all })),
      salesTrend,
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
          pallyBillId: true, pallyPaymentUrl: true, pallyTransactionId: true, enotInvoiceId: true, enotPaymentUrl: true, enotService: true, enotCredited: true, enotCommissionAmount: true, enotPayTime: true, paidAt: true, createdAt: true, updatedAt: true,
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
        select: { id: true, email: true, name: true, createdAt: true, agreedAt: true, blockedAt: true, blockedReason: true, _count: { select: { orders: true } } },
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

  app.get("/api/admin/webhooks/enot", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pagination(query);
    const [total, items] = await Promise.all([
      prisma.enotWebhookEvent.count(),
      prisma.enotWebhookEvent.findMany({
        skip, take: limit, orderBy: { receivedAt: "desc" },
        select: { id: true, invoiceId: true, orderId: true, callbackStatus: true, signatureValid: true, processingStatus: true, reason: true, receivedAt: true, processedAt: true },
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

  app.get("/api/admin/integrations/database-check", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const started = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      return { remoteStatus: "connected", checkedAt: new Date().toISOString(), latencyMs: Date.now() - started };
    } catch (error) {
      request.log.error({ err: error }, "Admin database connectivity check failed");
      return reply.code(503).send({ error: "База данных не отвечает" });
    }
  });

  app.get("/api/admin/integrations/foxreload-check", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    if (!foxreload.isConfigured()) return reply.code(503).send({ error: "FoxReload API is not configured" });
    const started = Date.now();
    try {
      await foxreload.getCategories();
      return { remoteStatus: "reachable", checkedAt: new Date().toISOString(), latencyMs: Date.now() - started };
    } catch (error) {
      request.log.error({ err: error }, "Admin FoxReload connectivity check failed");
      return reply.code(502).send({ error: "FoxReload API не отвечает" });
    }
  });

  app.get("/api/admin/payments/:id/pally-status", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    if (!isPallyConfigured()) return reply.code(503).send({ error: "Pally API is not configured" });
    const id = (request.params as { id?: string }).id || "";
    const payment = await prisma.payment.findUnique({ where: { id }, select: { pallyBillId: true, orderId: true, amount: true, currency: true } });
    if (!payment) return reply.code(404).send({ error: "Платёж не найден" });
    if (!payment.pallyBillId) return reply.code(409).send({ error: "У платежа нет Bill ID для проверки" });
    try {
      const result = await getPallyPaymentStatus(payment.pallyBillId);
      const data = result && typeof result === "object" && !Array.isArray(result) ? result as Record<string, unknown> : {};
      const safe = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value).slice(0, 256) : null;
      return {
        localOrderId: payment.orderId,
        expectedAmount: payment.amount.toString(),
        expectedCurrency: payment.currency,
        remoteStatus: safe(data.Status ?? data.status),
        remoteOrderId: safe(data.InvId ?? data.order_id ?? data.orderId),
        remoteAmount: safe(data.OutSum ?? data.amount),
        remoteCurrency: safe(data.CurrencyIn ?? data.currency_in ?? data.currency),
        checkedAt: new Date().toISOString(),
      };
    } catch (error) {
      request.log.error({ err: error, paymentId: id }, "Admin Pally status check failed");
      return reply.code(502).send({ error: "Не удалось получить статус платежа от Pally" });
    }
  });

  app.get("/api/admin/orders/:id/foxreload-status", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    if (!foxreload.isConfigured()) return reply.code(503).send({ error: "FoxReload API is not configured" });
    const id = (request.params as { id?: string }).id || "";
    const order = await prisma.order.findUnique({ where: { id }, select: { foxReloadOrderId: true, productId: true, quantity: true } });
    if (!order) return reply.code(404).send({ error: "Заказ не найден" });
    if (!order.foxReloadOrderId) return reply.code(409).send({ error: "Заказ ещё не имеет ID заказа FoxReload" });
    try {
      const result = await foxreload.getOrder(order.foxReloadOrderId);
      const data = result && typeof result === "object" && !Array.isArray(result) ? result as Record<string, unknown> : {};
      const safe = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value).slice(0, 256) : null;
      const remoteItems = Array.isArray(data.items) ? data.items.slice(0, 20).map(item => {
        const row = item && typeof item === "object" && !Array.isArray(item) ? item as Record<string, unknown> : {};
        return { id: safe(row.id), itemId: safe(row.itemId ?? row.item_id), status: safe(row.status), quantity: safe(row.quantity) };
      }) : [];
      return {
        localOrderId: id,
        supplierOrderId: order.foxReloadOrderId,
        remoteStatus: safe(data.status),
        remoteCreatedAt: safe(data.createdAt ?? data.created_at),
        remoteUpdatedAt: safe(data.updatedAt ?? data.updated_at),
        items: remoteItems,
        checkedAt: new Date().toISOString(),
      };
    } catch (error) {
      request.log.error({ err: error, orderId: id }, "Admin FoxReload status check failed");
      return reply.code(502).send({ error: "Не удалось получить статус заказа от FoxReload" });
    }
  });

  app.get("/api/admin/finance", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const now = new Date();
    const to = typeof query.to === "string" && !Number.isNaN(Date.parse(query.to)) ? new Date(query.to) : now;
    const requestedFrom = typeof query.from === "string" && !Number.isNaN(Date.parse(query.from))
      ? new Date(query.from)
      : new Date(to.getTime() - 29 * 24 * 60 * 60 * 1000);
    const from = new Date(Math.max(requestedFrom.getTime(), to.getTime() - 89 * 24 * 60 * 60 * 1000));
    if (from > to) return reply.code(400).send({ error: "Некорректный диапазон дат" });
    const financeWhere = { status: "PAID", currency: "RUB", paidAt: { gte: from, lte: to } };
    const [totalPaidCount, payments] = await Promise.all([
      prisma.payment.count({ where: financeWhere }),
      prisma.payment.findMany({
        where: financeWhere,
        select: { amount: true, currency: true, paidAt: true, order: { select: { total: true, supplierCost: true } } },
        orderBy: { paidAt: "asc" },
        take: 10000,
      }),
    ]);
    const days = new Map<string, { revenue: number; revenueWithCostSnapshot: number; supplierCost: number; paidCount: number; missingCostCount: number }>();
    let revenue = 0;
    let revenueWithCostSnapshot = 0;
    let supplierCost = 0;
    let missingCostCount = 0;
    for (const payment of payments) {
      const amount = Number(payment.amount);
      const cost = payment.order?.supplierCost == null ? null : Number(payment.order.supplierCost);
      revenue += amount;
      if (cost == null) missingCostCount += 1;
      else { supplierCost += cost; revenueWithCostSnapshot += amount; }
      const key = (payment.paidAt || to).toISOString().slice(0, 10);
      const day = days.get(key) || { revenue: 0, revenueWithCostSnapshot: 0, supplierCost: 0, paidCount: 0, missingCostCount: 0 };
      day.revenue += amount;
      day.paidCount += 1;
      if (cost == null) day.missingCostCount += 1;
      else { day.supplierCost += cost; day.revenueWithCostSnapshot += amount; }
      days.set(key, day);
    }
    return {
      from: from.toISOString(),
      to: to.toISOString(),
      currency: "RUB",
      paidCount: totalPaidCount,
      truncated: totalPaidCount > payments.length,
      revenue: revenue.toFixed(2),
      supplierCost: supplierCost.toFixed(2),
      revenueWithCostSnapshot: revenueWithCostSnapshot.toFixed(2),
      grossProfitEstimate: (revenueWithCostSnapshot - supplierCost).toFixed(2),
      missingCostCount,
      pallyFees: null,
      netProfit: null,
      days: [...days.entries()].map(([date, value]) => ({
        date,
        ...value,
        grossProfitEstimate: (value.revenueWithCostSnapshot - value.supplierCost).toFixed(2),
        revenueWithCostSnapshot: value.revenueWithCostSnapshot.toFixed(2),
        revenue: value.revenue.toFixed(2),
        supplierCost: value.supplierCost.toFixed(2),
      })),
      note: "Оценка до комиссий Pally, возвратов, FX и прочих расходов. Данные основаны на оплаченных платежах и сохранённых снимках себестоимости.",
    };
  });

  app.get("/api/admin/audit-log", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pagination(query);
    const [total, items] = await Promise.all([
      prisma.adminAuditLog.count(),
      prisma.adminAuditLog.findMany({
        skip, take: limit, orderBy: { createdAt: "desc" },
        select: { id: true, actorEmail: true, action: true, entityType: true, entityId: true, details: true, createdAt: true },
      }),
    ]);
    return { items, page, limit, total };
  });

  app.get("/api/admin/catalog/pricing-drafts", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pagination(query);
    const [total, items] = await Promise.all([
      prisma.catalogPricingDraft.count(),
      prisma.catalogPricingDraft.findMany({ skip, take: limit, orderBy: { updatedAt: "desc" } }),
    ]);
    return { items: items.map(item => ({ ...item, supplierPrice: item.supplierPrice.toString(), markupPercent: item.markupPercent.toString(), retailPrice: item.retailPrice.toString() })), page, limit, total };
  });

  app.put("/api/admin/catalog/:id/pricing-draft", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const id = (request.params as { id?: string }).id || "";
    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body)
      ? request.body as Record<string, unknown>
      : {};
    const productName = typeof body.productName === "string" ? body.productName.trim().slice(0, 200) : "";
    const supplierPrice = typeof body.supplierPrice === "string" || typeof body.supplierPrice === "number" ? Number(body.supplierPrice) : NaN;
    const markupPercent = typeof body.markupPercent === "string" || typeof body.markupPercent === "number" ? Number(body.markupPercent) : NaN;
    if (!id || id.length > 128 || !productName || !Number.isFinite(supplierPrice) || supplierPrice <= 0 || supplierPrice > 10000000 || !Number.isFinite(markupPercent) || markupPercent < 0 || markupPercent > 200) {
      return reply.code(400).send({ error: "Проверьте товар, закупочную цену и наценку (0–200%)" });
    }
    const paymentMethod = body.paymentMethod === "usdt_trc20" || body.paymentMethod === "usdt_erc20" ? body.paymentMethod : "sbp";
    const usdtRubRate = typeof body.usdtRubRate === "string" || typeof body.usdtRubRate === "number" ? Number(body.usdtRubRate) : 0;
    let paymentPricing;
    try {
      paymentPricing = calculatePaymentAwarePrice(supplierPrice, markupPercent, paymentMethod, usdtRubRate);
    } catch (error) {
      return reply.code(400).send({ error: error instanceof Error ? error.message : "Не удалось рассчитать комиссию" });
    }
    if (!paymentPricing.isWithinPaymentLimits) {
      return reply.code(400).send({ error: `Цена ${paymentPricing.retailPrice} ₽ не входит в лимиты выбранного способа оплаты (${paymentPricing.minimumPayment}–${paymentPricing.maximumPayment} ₽)` });
    }
    const retailPrice = paymentPricing.retailPrice;
    const previous = await prisma.catalogPricingDraft.findUnique({ where: { productId: id } });
    const saved = await prisma.$transaction(async tx => {
      const draft = await tx.catalogPricingDraft.upsert({
        where: { productId: id },
        create: { productId: id, productName, supplierPrice, markupPercent, retailPrice, updatedByEmail: user.email, status: "DRAFT" },
        update: { productName, supplierPrice, markupPercent, retailPrice, updatedByEmail: user.email, status: "DRAFT" },
      });
      await tx.adminAuditLog.create({
        data: {
          actorEmail: user.email,
          action: previous ? "CATALOG_PRICE_DRAFT_UPDATED" : "CATALOG_PRICE_DRAFT_CREATED",
          entityType: "CATALOG_PRODUCT",
          entityId: id,
          details: {
            productName,
            previousMarkupPercent: previous?.markupPercent.toString() ?? null,
            markupPercent: markupPercent.toFixed(2),
            supplierPrice: supplierPrice.toFixed(2),
            retailPrice: retailPrice.toFixed(2),
            status: "DRAFT",
          },
        },
      });
      return draft;
    });
    return { item: { ...saved, supplierPrice: saved.supplierPrice.toString(), markupPercent: saved.markupPercent.toString(), retailPrice: saved.retailPrice.toString() }, published: false, paymentPricing };
  });

  app.get("/api/admin/catalog", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    try {
      const query = (request.query || {}) as Record<string, unknown>;
      const pageValue = Number(query.page ?? 1);
      const limitValue = Number(query.limit ?? 50);
      const page = Number.isSafeInteger(pageValue) ? Math.min(100000, Math.max(1, pageValue)) : 1;
      const limit = Number.isSafeInteger(limitValue) ? Math.min(100, Math.max(1, limitValue)) : 50;
      const raw = await foxreload.getAllEsimProducts();
      const all = extractCatalogItems(raw);
      const filtered = filterCatalogProducts(all);
      const [drafts, pricedItems] = await Promise.all([
        prisma.catalogPricingDraft.findMany({ select: { productId: true, markupPercent: true, retailPrice: true, status: true, updatedAt: true } }),
        Promise.resolve(filtered.products.map(product => ({ ...applyRetailPricing(product), supplierPrice: String(product.price) }))),
      ]);
      const draftByProduct = new Map(drafts.map(draft => [draft.productId, draft]));
      const items = pricedItems.map(product => {
        const draft = draftByProduct.get(product.id);
        const recommendation = getRecommendedMarkup(product.attributes?.internet_gb, { name: product.name, attributes: product.attributes });
        const recommendedRetailPrice = calculateRecommendedRetailPrice(product.supplierPrice, recommendation.markupPercent);
        const paymentAwareRecommendation = calculatePaymentAwarePrice(product.supplierPrice, recommendation.markupPercent, "sbp");
        return {
          ...product,
          recommendedMarkupPercent: recommendation.markupPercent,
          markupTier: recommendation.tier,
          markupTierLabel: recommendation.label,
          recommendedRetailPrice,
          recommendedProfit: recommendedRetailPrice - Number(product.supplierPrice),
          paymentAwareRecommendation,
          pricingDraft: draft ? { markupPercent: draft.markupPercent.toString(), retailPrice: draft.retailPrice.toString(), status: draft.status, updatedAt: draft.updatedAt } : null,
        };
      });

      const text = typeof query.q === "string" ? query.q.trim().toLocaleLowerCase("ru-RU").slice(0, 120) : "";
      const country = typeof query.country === "string" ? query.country.trim().toUpperCase().slice(0, 12) : "";
      const minGb = Number(query.minGb);
      const minPrice = Number(query.minPrice);
      const maxPrice = Number(query.maxPrice);
      const validity = Number(query.validity);
      const onlyDrafts = query.onlyDrafts === "true";
      const countryOf = (item: any) => String(item.attributes?.country ?? item.attributes?.country_code ?? item.attributes?.countryCode ?? "").trim().toUpperCase();
      const numberOf = (value: unknown) => {
        const number = Number(value);
        return Number.isFinite(number) ? number : null;
      };
      const countryOptionsMap = new Map<string, string>();
      for (const item of items) {
        const code = countryOf(item);
        if (!code) continue;
        const label = code;
        if (!countryOptionsMap.has(code)) countryOptionsMap.set(code, label || code);
      }
      const matching = items.filter((item: any) => {
        const attrs = item.attributes || {};
        const itemCountry = countryOf(item);
        const haystack = [item.name, item.title, item.id, itemCountry, attrs.country_name, attrs.countryName]
          .filter(Boolean).join(" ").toLocaleLowerCase("ru-RU");
        const gb = numberOf(attrs.internet_gb ?? attrs.internetGb);
        const price = numberOf(item.price);
        const days = numberOf(attrs.package_period_days ?? attrs.validity_days ?? attrs.validityDays);
        if (text && !haystack.includes(text)) return false;
        if (country && itemCountry !== country) return false;
        if (Number.isFinite(minGb) && minGb > 0 && (gb === null || gb < minGb)) return false;
        if (Number.isFinite(minPrice) && minPrice >= 0 && minPrice > 0 && (price === null || price < minPrice)) return false;
        if (Number.isFinite(maxPrice) && maxPrice > 0 && (price === null || price > maxPrice)) return false;
        if (Number.isFinite(validity) && validity > 0 && days !== validity) return false;
        if (onlyDrafts && !item.pricingDraft) return false;
        return true;
      });
      const start = (page - 1) * limit;
      return {
        items: matching.slice(start, start + limit),
        page, limit, total: matching.length,
        catalogTotal: items.length,
        fetched: all.length,
        excluded: filtered.excluded,
        duplicatesRemoved: filtered.duplicatesRemoved,
        draftsCount: drafts.length,
        countryOptions: [...countryOptionsMap.entries()].sort((a, b) => a[1].localeCompare(b[1], "ru")).map(([value, label]) => ({ value, label })),
        providerConfigured: foxreload.isConfigured(),
        note: "Только чтение каталога поставщика. Заказы и списания не выполняются.",
      };
    } catch (error) {
      request.log.error({ err: error }, "Admin catalog inspection failed");
      return reply.code(503).send({ error: "Не удалось получить каталог поставщика" });
    }
  });
}
