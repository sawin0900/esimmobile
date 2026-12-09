import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { prisma, findSession } from "../lib/auth";
import { defaultRateLimitStore, enforceRateLimit, type RateLimitStore } from "../lib/rate-limit";
import { isAdminEmail } from "../lib/admin-auth";

const COOKIE = "esim_session";
type AdminCommerceRouteOptions = {
  rateLimitStore?: RateLimitStore;
};

async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  const token = (request as any).cookies?.[COOKIE];
  if (!token) { await reply.code(401).send({ error: "Не авторизован" }); return null; }
  const session = await findSession(token);
  if (!session || session.expiresAt <= new Date()) { await reply.code(401).send({ error: "Не авторизован" }); return null; }
  if (!isAdminEmail(session.user.email)) { await reply.code(403).send({ error: "Недостаточно прав" }); return null; }
  reply.header("Cache-Control", "no-store, private");
  return session.user;
}

function pageArgs(query: Record<string, unknown>) {
  const p = Number(query.page ?? 1), l = Number(query.limit ?? 25);
  const page = Number.isSafeInteger(p) ? Math.min(100000, Math.max(1, p)) : 1;
  const limit = Number.isSafeInteger(l) ? Math.min(100, Math.max(1, l)) : 25;
  return { page, limit, skip: (page - 1) * limit };
}

export async function adminCommerceRoutes(app: FastifyInstance, options: AdminCommerceRouteOptions = {}) {
  const rateLimitStore = options.rateLimitStore ?? defaultRateLimitStore;
  app.post("/api/support/tickets", async (request, reply) => {
    const ip = request.ip || "unknown";
    if (!await enforceRateLimit(request, reply, rateLimitStore, "support-ticket:" + ip, 5, 60 * 60 * 1000, { error: "Слишком много обращений. Попробуйте позже." })) return;
    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const orderId = typeof body.orderId === "string" ? body.orderId.trim().slice(0, 100) : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return reply.code(400).send({ error: "Укажите корректный email" });
    if (subject.length < 3 || subject.length > 120) return reply.code(400).send({ error: "Тема должна содержать от 3 до 120 символов" });
    if (message.length < 10 || message.length > 5000) return reply.code(400).send({ error: "Сообщение должно содержать от 10 до 5000 символов" });
    const ticket = await prisma.supportTicket.create({ data: { email, subject, message, orderId: orderId || null } });
    return reply.code(201).send({ received: true, ticketNumber: ticket.id });
  });

  app.get("/api/admin/support/tickets", async (request, reply) => {
    const admin = await requireAdmin(request, reply); if (!admin) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pageArgs(query);
    const status = typeof query.status === "string" && ["NEW", "IN_PROGRESS", "RESOLVED"].includes(query.status) ? query.status : undefined;
    const where = status ? { status } : {};
    const [total, items] = await Promise.all([
      prisma.supportTicket.count({ where }),
      prisma.supportTicket.findMany({ where, skip, take: limit, orderBy: { createdAt: "desc" }, select: { id: true, email: true, subject: true, message: true, orderId: true, status: true, adminNote: true, createdAt: true, updatedAt: true } }),
    ]);
    return { items, total, page, limit };
  });

  app.patch("/api/admin/support/tickets/:id", async (request, reply) => {
    const admin = await requireAdmin(request, reply); if (!admin) return;
    const id = (request.params as { id?: string }).id || "";
    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    const status = typeof body.status === "string" ? body.status : "";
    const adminNote = typeof body.adminNote === "string" ? body.adminNote.trim().slice(0, 3000) : undefined;
    if (!id || !["NEW", "IN_PROGRESS", "RESOLVED"].includes(status)) return reply.code(400).send({ error: "Некорректный статус обращения" });
    const previous = await prisma.supportTicket.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!previous) return reply.code(404).send({ error: "Обращение не найдено" });
    const saved = await prisma.$transaction(async tx => {
      const item = await tx.supportTicket.update({ where: { id }, data: { status, ...(adminNote === undefined ? {} : { adminNote }) } });
      await tx.adminAuditLog.create({ data: { actorEmail: admin.email, action: "SUPPORT_TICKET_UPDATED", entityType: "SUPPORT_TICKET", entityId: id, details: { previousStatus: previous.status, status, adminNoteChanged: adminNote !== undefined } } });
      return item;
    });
    return { item: { ...saved } };
  });

  app.get("/api/admin/promos", async (request, reply) => {
    const admin = await requireAdmin(request, reply); if (!admin) return;
    const query = (request.query || {}) as Record<string, unknown>;
    const { page, limit, skip } = pageArgs(query);
    const [total, items] = await Promise.all([
      prisma.promoCode.count(),
      prisma.promoCode.findMany({ skip, take: limit, orderBy: { updatedAt: "desc" } }),
    ]);
    return { items: items.map(x => ({ ...x, discountValue: x.discountValue.toString() })), total, page, limit, activationEnabled: false };
  });

  app.post("/api/admin/promos", async (request, reply) => {
    const admin = await requireAdmin(request, reply); if (!admin) return;
    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const discountType = body.discountType === "FIXED" ? "FIXED" : body.discountType === "PERCENT" ? "PERCENT" : "";
    const discountValue = typeof body.discountValue === "string" || typeof body.discountValue === "number" ? Number(body.discountValue) : NaN;
    const maxRedemptions = body.maxRedemptions == null || body.maxRedemptions === "" ? null : Number(body.maxRedemptions);
    const startsAt = body.startsAt ? new Date(String(body.startsAt)) : null;
    const endsAt = body.endsAt ? new Date(String(body.endsAt)) : null;
    if (!/^[A-Z0-9_-]{3,32}$/.test(code) || !discountType || !Number.isFinite(discountValue) || discountValue <= 0 || (discountType === "PERCENT" && discountValue > 100) || (discountType === "FIXED" && discountValue > 1000000) || (maxRedemptions !== null && (!Number.isSafeInteger(maxRedemptions) || maxRedemptions < 1 || maxRedemptions > 1000000)) || (startsAt && Number.isNaN(startsAt.getTime())) || (endsAt && Number.isNaN(endsAt.getTime())) || (startsAt && endsAt && startsAt >= endsAt)) {
      return reply.code(400).send({ error: "Проверьте код, размер скидки, лимит и даты" });
    }
    try {
      const item = await prisma.$transaction(async tx => {
        const created = await tx.promoCode.create({ data: { code, discountType, discountValue, maxRedemptions, startsAt, endsAt, status: "DRAFT", createdByEmail: admin.email } });
        await tx.adminAuditLog.create({ data: { actorEmail: admin.email, action: "PROMO_DRAFT_CREATED", entityType: "PROMO_CODE", entityId: created.id, details: { code, discountType, discountValue: discountValue.toString(), status: "DRAFT" } } });
        return created;
      });
      return reply.code(201).send({ item: { ...item, discountValue: item.discountValue.toString() }, activationEnabled: false });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002") return reply.code(409).send({ error: "Такой промокод уже существует" });
      throw error;
    }
  });

  app.patch("/api/admin/promos/:id", async (request, reply) => {
    const admin = await requireAdmin(request, reply); if (!admin) return;
    const id = (request.params as { id?: string }).id || "";
    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    const status = body.status === "PAUSED" ? "PAUSED" : body.status === "DRAFT" ? "DRAFT" : "";
    if (!id || !status) return reply.code(400).send({ error: "Промокод можно сохранить как черновик или приостановить" });
    const previous = await prisma.promoCode.findUnique({ where: { id }, select: { id: true, status: true, code: true } });
    if (!previous) return reply.code(404).send({ error: "Промокод не найден" });
    const item = await prisma.$transaction(async tx => {
      const updated = await tx.promoCode.update({ where: { id }, data: { status } });
      await tx.adminAuditLog.create({ data: { actorEmail: admin.email, action: "PROMO_DRAFT_STATUS_UPDATED", entityType: "PROMO_CODE", entityId: id, details: { code: previous.code, previousStatus: previous.status, status } } });
      return updated;
    });
    return { item: { ...item, discountValue: item.discountValue.toString() }, activationEnabled: false };
  });
}
