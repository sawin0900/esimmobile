import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { findSession, prisma, rateLimit } from "../lib/auth";
import { isAdminEmail } from "../lib/admin-auth";

const COOKIE = "esim_session";
const STATUSES = ["NEW", "IN_PROGRESS", "RESOLVED"] as const;
type TicketStatus = typeof STATUSES[number];

type TicketInput = { email: string; subject: string; message: string; orderId: string | null };
type TicketUpdate = { status: TicketStatus; adminNote: string };
type Ticket = {
  id: string;
  email: string;
  subject: string;
  message: string;
  orderId: string | null;
  status: string;
  adminNote: string | null;
  createdAt: Date;
};

type SupportStore = {
  create(input: TicketInput): Promise<Ticket>;
  list(status: TicketStatus | undefined, limit: number): Promise<Ticket[]>;
  update(id: string, input: TicketUpdate): Promise<Ticket | null>;
};

type AdminUser = { id: string; email: string; name?: string | null };

type SupportRouteOptions = {
  store?: SupportStore;
  authenticateAdmin?: (request: FastifyRequest, reply: FastifyReply) => Promise<AdminUser | null>;
};

const selectTicket = {
  id: true,
  email: true,
  subject: true,
  message: true,
  orderId: true,
  status: true,
  adminNote: true,
  createdAt: true,
} as const;

const defaultStore: SupportStore = {
  create: input => prisma.supportTicket.create({ data: input, select: selectTicket }),
  list: (status, limit) => prisma.supportTicket.findMany({
    where: status ? { status } : {},
    take: limit,
    orderBy: { createdAt: "desc" },
    select: selectTicket,
  }),
  update: async (id, input) => {
    const changed = await prisma.supportTicket.updateMany({ where: { id }, data: input });
    if (changed.count !== 1) return null;
    return prisma.supportTicket.findUnique({ where: { id }, select: selectTicket });
  },
};

async function defaultAuthenticateAdmin(request: FastifyRequest, reply: FastifyReply): Promise<AdminUser | null> {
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

export async function supportRoutes(app: FastifyInstance, options: SupportRouteOptions = {}) {
  const store = options.store || defaultStore;
  const authenticateAdmin = options.authenticateAdmin || defaultAuthenticateAdmin;

  app.post("/api/support/tickets", async (request, reply) => {
    const ip = request.ip || "unknown";
    if (!rateLimit(`support-ticket:${ip}`, 5, 10 * 60 * 1000)) {
      return reply.code(429).send({ error: "Слишком много обращений. Попробуйте позже." });
    }

    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body)
      ? request.body as Record<string, unknown>
      : {};
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return reply.code(400).send({ error: "Укажите корректный email" });
    }
    if (subject.length < 3 || subject.length > 120) {
      return reply.code(400).send({ error: "Тема обращения должна содержать от 3 до 120 символов" });
    }
    if (message.length < 10 || message.length > 5000) {
      return reply.code(400).send({ error: "Сообщение должно содержать от 10 до 5000 символов" });
    }
    if (orderId.length > 100) {
      return reply.code(400).send({ error: "Некорректный номер заказа" });
    }

    const ticket = await store.create({
      email,
      subject,
      message,
      orderId: orderId || null,
    });
    return reply.code(201).send({ ok: true, ticketNumber: ticket.id });
  });

  app.get("/api/admin/support/tickets", async (request, reply) => {
    const admin = await authenticateAdmin(request, reply);
    if (!admin) return;

    const query = (request.query || {}) as Record<string, unknown>;
    const rawStatus = typeof query.status === "string" ? query.status : "";
    if (rawStatus && !STATUSES.includes(rawStatus as TicketStatus)) {
      return reply.code(400).send({ error: "Некорректный статус обращения" });
    }
    const rawLimit = Number(query.limit ?? 100);
    const limit = Number.isSafeInteger(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 100;
    const items = await store.list((rawStatus || undefined) as TicketStatus | undefined, limit);
    return { items };
  });

  app.patch("/api/admin/support/tickets/:id", async (request, reply) => {
    const admin = await authenticateAdmin(request, reply);
    if (!admin) return;

    const id = (request.params as { id: string }).id;
    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body)
      ? request.body as Record<string, unknown>
      : {};
    const status = body.status;
    const adminNote = typeof body.adminNote === "string" ? body.adminNote : "";

    if (!id || id.length > 64) return reply.code(400).send({ error: "Некорректный номер обращения" });
    if (typeof status !== "string" || !STATUSES.includes(status as TicketStatus)) {
      return reply.code(400).send({ error: "Некорректный статус обращения" });
    }
    if (adminNote.length > 3000) return reply.code(400).send({ error: "Заметка слишком длинная" });

    const item = await store.update(id, { status: status as TicketStatus, adminNote: adminNote.trim() });
    if (!item) return reply.code(404).send({ error: "Обращение не найдено" });
    return { item };
  });
}
