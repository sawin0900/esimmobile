import { FastifyInstance } from "fastify";
import { decryptStoredEsim } from "../lib/foxreload-esim-completion";
import { prisma, hashPassword, verifyPassword, randomToken, hashToken, rateLimit } from "../lib/auth";
import { sendPasswordResetEmail } from "../lib/mailer";

const COOKIE = "esim_session";
const WEEK = 7 * 24 * 60 * 60 * 1000;

function cookieOpts(maxAge?: number) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAge ?? WEEK / 1000,
  };
}

async function getUser(req: any) {
  const token = req.cookies?.[COOKIE];
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { token }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

export async function authRoutes(app: FastifyInstance) {
  app.post("/api/auth/register", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!rateLimit(`reg:${ip}`, 5, 60000)) return reply.code(429).send({ error: "Слишком много попыток" });
    const b = req.body as any;
    const email = String(b.email || "").trim().toLowerCase();
    const name = String(b.name || "").trim();
    const password = String(b.password || "");
    const password2 = String(b.password2 || "");
    const agree = !!b.agree;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply.code(400).send({ error: "Некорректный email" });
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
      return reply.code(400).send({ error: "Пароль: минимум 8 символов, буквы и цифры" });
    if (password !== password2) return reply.code(400).send({ error: "Пароли не совпадают" });
    if (!agree) return reply.code(400).send({ error: "Необходимо согласие с документами" });
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) return reply.code(409).send({ error: "Пользователь с таким email уже существует" });
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({ data: { email, name: name || null, passwordHash, agreedAt: new Date() } });
    const token = randomToken();
    await prisma.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + WEEK) } });
    reply.setCookie(COOKIE, token, cookieOpts());
    return { ok: true, user: { id: user.id, email: user.email, name: user.name } };
  });

  app.post("/api/auth/login", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!rateLimit(`login:${ip}`, 10, 60000)) return reply.code(429).send({ error: "Слишком много попыток" });
    const b = req.body as any;
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(password, user.passwordHash)))
      return reply.code(401).send({ error: "Неверный email или пароль" });
    const token = randomToken();
    await prisma.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + WEEK) } });
    reply.setCookie(COOKIE, token, cookieOpts());
    return { ok: true, user: { id: user.id, email: user.email, name: user.name } };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const token = (req as any).cookies?.[COOKIE];
    if (token) await prisma.session.deleteMany({ where: { token } });
    reply.clearCookie(COOKIE, { path: "/" });
    return { ok: true };
  });

  app.get("/api/auth/me", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    return { id  app.post("/api/auth/forgot-password", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!rateLimit(`forgot:${ip}`, 3, 300000)) {
      return reply.code(429).send({ error: "Слишком много попыток" });
    }

    const email = String((req.body as any)?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return reply.code(400).send({ error: "Некорректный email" });
    }

    const genericMessage = "Если аккаунт с таким email существует, инструкция по восстановлению будет отправлена.";
    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      await prisma.passwordResetToken.deleteMany({
        where: { userId: user.id, usedAt: null },
      });

      const raw = randomToken();
      const tokenRecord = await prisma.passwordResetToken.create({
        data: {
          tokenHash: hashToken(raw),
          userId: user.id,
          expiresAt: new Date(Date.now() + 3600000),
        },
      });

      try {
        await sendPasswordResetEmail(user.email, raw);
      } catch (error) {
        await prisma.passwordResetToken.deleteMany({
          where: { id: tokenRecord.id },
        });
        app.log.error(
          { errorName: error instanceof Error ? error.name : "UnknownError" },
          "Password reset email delivery failed",
        );
      }
    }

    return { ok: true, message: genericMessage };
  });

  app.post("/api/auth/reset-password", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!rateLimit(`reset:${ip}`, 10, 300000)) {
      return reply.code(429).send({ error: "Слишком много попыток. Попробуйте позже." });
    }

    const b = (req.body || {}) as any;
    const token = String(b.token || "");
    const password = String(b.password || "");

    if (!token || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return reply.code(400).send({
        error: "Пароль должен содержать минимум 8 символов, буквы и цифры",
      });
    }

    const now = new Date();
    const rec = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!rec || rec.usedAt || rec.expiresAt <= now) {
      return reply.code(400).send({ error: "Ссылка недействительна или срок её действия истёк" });
    }

    const passwordHash = await hashPassword(password);

    try {
      await prisma.$transaction(async (tx) => {
        const claimed = await tx.passwordResetToken.updateMany({
          where: {
            id: rec.id,
            usedAt: null,
            expiresAt: { gt: now },
          },
          data: { usedAt: now },
        });

        if (claimed.count !== 1) {
          throw new Error("RESET_TOKEN_ALREADY_USED");
        }

        await tx.user.update({
          where: { id: rec.userId },
          data: { passwordHash },
        });

        await tx.session.deleteMany({
          where: { userId: rec.userId },
        });
      });
    } catch (error) {
      if (error instanceof Error && error.message === "RESET_TOKEN_ALREADY_USED") {
        return reply.code(400).send({ error: "Ссылка недействительна или уже использована" });
      }
      throw error;
    }

    return { ok: true };
  });

serId: rec.userId } });
    return { ok: true };
  });

  app.get("/api/account/orders", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    const orders = await prisma.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        status: true,
        total: true,
        productName: true,
        quantity: true,
        createdAt: true,
        payment: {
          select: { status: true, amount: true, currency: true, paidAt: true },
        },
      },
    });
    return {
      items: orders.map((order) => ({
        id: order.id,
        status: order.status,
        total: order.total?.toString() ?? null,
        productName: order.productName,
        quantity: order.quantity,
        createdAt: order.createdAt,
        payment: order.payment ? {
          status: order.payment.status,
          amount: order.payment.amount.toString(),
          currency: order.payment.currency,
          paidAt: order.payment.paidAt,
        } : null,
      })),
    };
  });

  app.get("/api/account/esims", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    reply.header("Cache-Control", "no-store, private");
    const records = await prisma.esim.findMany({
      where: { userId: user.id, status: "active" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderId: true,
        remoteItemId: true,
        encryptedPayload: true,
        encryptionIv: true,
        encryptionAuthTag: true,
        createdAt: true,
      },
    });
    try {
      return {
        items: records.map(record => {
          if (!record.encryptedPayload || !record.encryptionIv || !record.encryptionAuthTag) {
            throw new Error("Encrypted eSIM payload is unavailable");
          }
          const secret = decryptStoredEsim({
            encryptedPayload: record.encryptedPayload,
            encryptionIv: record.encryptionIv,
            encryptionAuthTag: record.encryptionAuthTag,
          });
          return {
            id: record.id,
            orderId: record.orderId,
            remoteItemId: record.remoteItemId,
            activationCodes: secret.activationCodes,
            iccid: secret.iccid,
            createdAt: record.createdAt,
          };
        }),
      };
    } catch {
      return reply.code(503).send({ error: "Данные eSIM временно недоступны" });
    }
  });

serId: rec.userId } });
    return { ok: true };
  });

  app.get("/api/account/orders", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    const orders = await prisma.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        status: true,
        total: true,
        productName: true,
        quantity: true,
        createdAt: true,
        payment: {
          select: { status: true, amount: true, currency: true, paidAt: true },
        },
      },
    });
    return {
      items: orders.map((order) => ({
        id: order.id,
        status: order.status,
        total: order.total?.toString() ?? null,
        productName: order.productName,
        quantity: order.quantity,
        createdAt: order.createdAt,
        payment: order.payment ? {
          status: order.payment.status,
          amount: order.payment.amount.toString(),
          currency: order.payment.currency,
          paidAt: order.payment.paidAt,
        } : null,
      })),
    };
  });

  app.get("/api/account/esims", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    reply.header("Cache-Control", "no-store, private");
    const records = await prisma.esim.findMany({
      where: { userId: user.id, status: "active" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderId: true,
        remoteItemId: true,
        encryptedPayload: true,
        encryptionIv: true,
        encryptionAuthTag: true,
        createdAt: true,
      },
    });
    try {
      return {
        items: records.map(record => {
          if (!record.encryptedPayload || !record.encryptionIv || !record.encryptionAuthTag) {
            throw new Error("Encrypted eSIM payload is unavailable");
          }
          const secret = decryptStoredEsim({
            encryptedPayload: record.encryptedPayload,
            encryptionIv: record.encryptionIv,
            encryptionAuthTag: record.encryptionAuthTag,
          });
          return {
            id: record.id,
            orderId: record.orderId,
            remoteItemId: record.remoteItemId,
            activationCodes: secret.activationCodes,
            iccid: secret.iccid,
            createdAt: record.createdAt,
          };
        }),
      };
    } catch {
      return reply.code(503).send({ error: "Данные eSIM временно недоступны" });
    }
  });

  app.get("/api/account/profile", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
  });

  app.patch("/api/account/profile", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    const name = String((req.body as any).name || "").trim();
    const updated = await prisma.user.update({ where: { id: user.id }, data: { name: name || null } });
    return { id: updated.id, email: updated.email, name: updated.name };
  });
}
