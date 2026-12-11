import { isFullPayment } from "../lib/full-payment";
import { FastifyInstance } from "fastify";
import { decryptStoredEsim } from "../lib/foxreload-esim-completion";
import { prisma, hashPassword, verifyPassword, randomToken, hashToken, createSession, findSession, deleteSession } from "../lib/auth";
import { defaultRateLimitStore, enforceRateLimit, type RateLimitStore } from "../lib/rate-limit";
import { sendPasswordResetEmail, sendEmailVerificationEmail } from "../lib/mailer";

const COOKIE = "esim_session";
const WEEK = 7 * 24 * 60 * 60 * 1000;
const EMAIL_VERIFICATION_TTL = 24 * 60 * 60 * 1000;

type AuthRouteOptions = {
  sendVerificationEmail?: typeof sendEmailVerificationEmail;
  sendPasswordResetEmail?: typeof sendPasswordResetEmail;
  rateLimitStore?: RateLimitStore;
};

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
  const session = await findSession(token);
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

export async function authRoutes(app: FastifyInstance, options: AuthRouteOptions = {}) {
  const rateLimitStore = options.rateLimitStore ?? defaultRateLimitStore;
  app.post("/api/auth/register", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!await enforceRateLimit(req, reply, rateLimitStore, `reg:${ip}`, 5, 60000)) return;
    const b = (req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {}) as any;
    const email = String(b.email || "").trim().toLowerCase();
    const name = String(b.name || "").trim();
    const agree = !!b.agree;
    if (email.length > 254 || name.length > 80) {
      return reply.code(400).send({ error: "Некорректная длина данных" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply.code(400).send({ error: "Некорректный email" });
    if (!agree) return reply.code(400).send({ error: "Необходимо согласие с документами" });
    const genericMessage = "Если адрес можно зарегистрировать, инструкция по подтверждению будет отправлена на эту почту.";
    const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (exists) return reply.code(202).send({ ok: true, message: genericMessage });

    const now = new Date();
    await prisma.pendingRegistration.deleteMany({ where: { expiresAt: { lte: now } } });
    const existingPending = await prisma.pendingRegistration.findUnique({ where: { email } });
    if (existingPending) {
      return reply.code(202).send({ ok: true, message: genericMessage });
    }

    const rawToken = randomToken();
    const expiresAt = new Date(now.getTime() + EMAIL_VERIFICATION_TTL);
    let pending: { id: string };
    try {
      pending = await prisma.pendingRegistration.create({
        data: { email, name: name || null, agreedAt: now, tokenHash: hashToken(rawToken), expiresAt, lastEmailSentAt: now },
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
        return reply.code(202).send({ ok: true, message: genericMessage });
      }
      throw error;
    }

    void (async () => {
      try {
        await (options.sendVerificationEmail || sendEmailVerificationEmail)(email, rawToken);
      } catch (error) {
        try {
          await prisma.pendingRegistration.deleteMany({ where: { id: pending.id } });
        } catch (cleanupError) {
          app.log.error(
            { errorName: cleanupError instanceof Error ? cleanupError.name : "UnknownError", pendingRegistrationId: pending.id },
            "Failed to clean up pending registration after email delivery failure",
          );
        }
        app.log.error(
          { errorName: error instanceof Error ? error.name : "UnknownError", pendingRegistrationId: pending.id },
          "Email verification delivery failed",
        );
      }
    })();
    return reply.code(202).send({ ok: true, message: genericMessage });
  });

  app.post("/api/auth/resend-verification", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!await enforceRateLimit(req, reply, rateLimitStore, `resend-verification:${ip}`, 3, 300000, { error: "Слишком много попыток. Попробуйте позже." })) return;

    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body as any : {};
    const email = String(body.email || "").trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return reply.code(400).send({ error: "Некорректный email" });
    }

    const genericMessage = "Если для этого адреса доступно подтверждение, инструкция будет отправлена повторно.";
    const now = new Date();
    const cooldownBefore = new Date(now.getTime() - 60000);
    const pending = await prisma.pendingRegistration.findUnique({ where: { email } });
    if (!pending || pending.expiresAt <= now || pending.usedAt) {
      return reply.code(202).send({ ok: true, message: genericMessage });
    }

    const rawToken = randomToken();
    const tokenHash = hashToken(rawToken);
    const claimed = await prisma.pendingRegistration.updateMany({
      where: {
        id: pending.id,
        usedAt: null,
        expiresAt: { gt: now },
        OR: [{ lastEmailSentAt: null }, { lastEmailSentAt: { lte: cooldownBefore } }],
      },
      data: {
        tokenHash,
        expiresAt: new Date(now.getTime() + EMAIL_VERIFICATION_TTL),
        lastEmailSentAt: now,
      },
    });

    if (claimed.count === 1) {
      void (async () => {
        try {
          await (options.sendVerificationEmail || sendEmailVerificationEmail)(email, rawToken);
        } catch (error) {
          try {
            await prisma.pendingRegistration.deleteMany({
              where: { id: pending.id, tokenHash },
            });
          } catch (cleanupError) {
            app.log.error(
              { errorName: cleanupError instanceof Error ? cleanupError.name : "UnknownError", pendingRegistrationId: pending.id },
              "Failed to clean up pending registration after resend delivery failure",
            );
          }
          app.log.error(
            { errorName: error instanceof Error ? error.name : "UnknownError", pendingRegistrationId: pending.id },
            "Email verification resend delivery failed",
          );
        }
      })();
    }

    return reply.code(202).send({ ok: true, message: genericMessage });
  });

  app.post("/api/auth/verify-email", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!await enforceRateLimit(req, reply, rateLimitStore, `verify-email:${ip}`, 10, 300000, { error: "Слишком много попыток. Попробуйте позже." })) return;
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body as any : {};
    const token = String(body.token || "");
    const password = String(body.password || "");
    const password2 = String(body.password2 || "");
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return reply.code(400).send({ error: "Ссылка недействительна или срок её действия истёк" });
    }
    if (password.length > 128 || password2.length > 128) {
      return reply.code(400).send({ error: "Некорректная длина пароля" });
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return reply.code(400).send({ error: "Пароль: минимум 8 символов, буквы и цифры" });
    }
    if (password !== password2) return reply.code(400).send({ error: "Пароли не совпадают" });
    const passwordHash = await hashPassword(password);
    const now = new Date();
    const tokenHash = hashToken(token);
    const pending = await prisma.pendingRegistration.findUnique({ where: { tokenHash } });
    if (!pending || pending.usedAt || pending.expiresAt <= now) {
      return reply.code(400).send({ error: "Ссылка недействительна или срок её действия истёк" });
    }

    try {
      await prisma.$transaction(async tx => {
        const claimed = await tx.pendingRegistration.updateMany({
          where: { id: pending.id, tokenHash, usedAt: null, expiresAt: { gt: now } },
          data: { usedAt: now },
        });
        if (claimed.count !== 1) throw new Error("EMAIL_VERIFICATION_TOKEN_ALREADY_USED");

        await tx.user.create({
          data: {
            email: pending.email,
            name: pending.name,
            passwordHash,
            agreedAt: pending.agreedAt,
            emailVerifiedAt: now,
          },
        });
        await tx.pendingRegistration.delete({ where: { id: pending.id } });
      });
    } catch (error) {
      if (error instanceof Error && error.message === "EMAIL_VERIFICATION_TOKEN_ALREADY_USED") {
        return reply.code(400).send({ error: "Ссылка недействительна или уже использована" });
      }
      if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
        return reply.code(400).send({ error: "Ссылка недействительна или уже использована" });
      }
      throw error;
    }
    return { ok: true, message: "Электронная почта подтверждена. Теперь можно войти." };
  });

  app.post("/api/auth/login", {
    preHandler: async (req, reply) => {
      const ip = req.ip || "unknown";
      if (!await enforceRateLimit(req, reply, rateLimitStore, `login:${ip}`, 10, 60000, {
        statusCode: 429,
        error: "Too Many Requests",
        message: "Слишком много попыток",
      })) return reply;
    },
  }, async (req, reply) => {
    const b = (req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {}) as any;
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");
    if (email.length > 254 || password.length > 128) {
      return reply.code(400).send({ error: "Некорректная длина данных" });
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(password, user.passwordHash)) || !user.emailVerifiedAt)
      return reply.code(401).send({ error: "Неверный email или пароль. Если вы недавно зарегистрировались, подтвердите адрес электронной почты." });
    if (user.blockedAt) return reply.code(403).send({ error: "Аккаунт заблокирован. Обратитесь в поддержку." });
    const token = await createSession(user.id, new Date(Date.now() + WEEK));
    reply.setCookie(COOKIE, token, cookieOpts());
    return { ok: true, user: { id: user.id, email: user.email, name: user.name } };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const token = (req as any).cookies?.[COOKIE];
    if (token) await deleteSession(token);
    reply.clearCookie(COOKIE, { path: "/" });
    return { ok: true };
  });

  app.get("/api/auth/me", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    reply.header("Cache-Control", "no-store, private");
    return { id: user.id, email: user.email, name: user.name, emailVerified: Boolean(user.emailVerifiedAt) };
  });

  app.post("/api/auth/forgot-password", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!await enforceRateLimit(req, reply, rateLimitStore, `forgot:${ip}`, 3, 300000)) return;

    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body as any : {};
    const email = String(body.email || "").trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return reply.code(400).send({ error: "Некорректный email" });
    }

    const genericMessage = "Если аккаунт существует, запрос принят. Этот ответ не подтверждает доставку письма.";
    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      const now = new Date();
      const activeToken = await prisma.passwordResetToken.findFirst({
        where: { userId: user.id, usedAt: null, expiresAt: { gt: now } },
        select: { id: true },
      });

      // Keep an already-issued link valid. Repeated requests must not let
      // someone who knows the address invalidate the mailbox owner's email.
      if (!activeToken) {
        const raw = randomToken();
        const tokenRecord = await prisma.passwordResetToken.create({
          data: {
            tokenHash: hashToken(raw),
            userId: user.id,
            expiresAt: new Date(now.getTime() + 3600000),
          },
        });

        void (async () => {
          try {
            await (options.sendPasswordResetEmail || sendPasswordResetEmail)(user.email, raw);
          } catch (error) {
            try {
              await prisma.passwordResetToken.deleteMany({
                where: { id: tokenRecord.id },
              });
            } catch (cleanupError) {
              app.log.error(
                { errorName: cleanupError instanceof Error ? cleanupError.name : "UnknownError", resetTokenId: tokenRecord.id },
                "Failed to clean up password reset token after email delivery failure",
              );
            }
            app.log.error(
              { errorName: error instanceof Error ? error.name : "UnknownError" },
              "Password reset email delivery failed",
            );
          }
        })();
      }
    }

    return reply.code(202).send({ message: genericMessage });
  });

  app.post("/api/auth/reset-password", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!await enforceRateLimit(req, reply, rateLimitStore, `reset:${ip}`, 10, 300000, { error: "Слишком много попыток. Попробуйте позже." })) return;

    const b = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body as any : {};
    const token = String(b.token || "");
    const password = String(b.password || "");

    if (!/^[a-f0-9]{64}$/i.test(token) || password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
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

        // Invalidate any other links issued concurrently; once one reset
        // succeeds, no older email may be used to change the password again.
        await tx.passwordResetToken.deleteMany({
          where: { userId: rec.userId, id: { not: rec.id }, usedAt: null },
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

  app.get("/api/account/favorites", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    reply.header("Cache-Control", "no-store, private");
    const favorites = await prisma.favoriteProduct.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, productId: true, productName: true, createdAt: true },
    });
    return { items: favorites };
  });

  app.post("/api/account/favorites", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    if (!await enforceRateLimit(req, reply, rateLimitStore, `favorites:${user.id}`, 60, 60_000)) return;
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body as Record<string, unknown>
      : {};
    const productId = typeof body.productId === "string" ? body.productId.trim() : "";
    const productName = typeof body.productName === "string" ? body.productName.trim() : "";
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(productId) ||
        !productName || productName.length > 200 || /[\x00-\x1f\x7f]/.test(productName)) {
      return reply.code(400).send({ error: "Некорректный тариф" });
    }
    const favoriteKey = { userId_productId: { userId: user.id, productId } };
    const existingFavorite = await prisma.favoriteProduct.findUnique({ where: favoriteKey, select: { id: true } });
    if (!existingFavorite) {
      const favoriteCount = await prisma.favoriteProduct.count({ where: { userId: user.id } });
      if (favoriteCount >= 100) return reply.code(409).send({ error: "В избранном может быть не более 100 тарифов" });
    }
    const favorite = await prisma.favoriteProduct.upsert({
      where: favoriteKey,
      create: { userId: user.id, productId, productName },
      update: { productName },
      select: { id: true, productId: true, productName: true, createdAt: true },
    });
    reply.header("Cache-Control", "no-store, private");
    return { item: favorite };
  });

  app.delete("/api/account/favorites", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body as Record<string, unknown>
      : {};
    const productId = typeof body.productId === "string" ? body.productId.trim() : "";
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(productId)) {
      return reply.code(400).send({ error: "Некорректный тариф" });
    }
    const result = await prisma.favoriteProduct.deleteMany({ where: { userId: user.id, productId } });
    reply.header("Cache-Control", "no-store, private");
    return { ok: true, deleted: result.count === 1 };
  });

  app.get("/api/account/orders", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    reply.header("Cache-Control", "no-store, private");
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
        order: {
          select: {
            status: true,
            fulfillmentStatus: true,
            total: true,
            payment: { select: { status: true, amount: true } },
          },
        },
      },
    });
    try {
      const fullyPaidRecords = records.filter(record =>
        record.order?.status === "completed" &&
        record.order.fulfillmentStatus === "DELIVERED" &&
        record.order.payment?.status === "PAID" &&
        isFullPayment(record.order.total?.toString() ?? null, record.order.payment.amount.toString()),
      );
      return {
        items: fullyPaidRecords.map(record => {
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
    reply.header("Cache-Control", "no-store, private");
    return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
  });

  app.patch("/api/account/profile", async (req, reply) => {
    const user = await getUser(req);
    if (!user) return reply.code(401).send({ error: "Не авторизован" });
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body as any : {};
    const name = String(body.name || "").trim();
    if (name.length > 80) return reply.code(400).send({ error: "Имя слишком длинное" });
    const updated = await prisma.user.update({ where: { id: user.id }, data: { name: name || null } });
    return { id: updated.id, email: updated.email, name: updated.name };
  });
}
