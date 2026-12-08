import { FastifyInstance } from "fastify";
import { prisma, hashPassword, verifyPassword, randomToken, hashToken, rateLimit } from "../lib/auth";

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
    if (!rateLimit(`reg:${ip}`, 5, 60000)) return reply.code(429).send({ error: "Слишком много попыток. Попробуйте позже." });
    const b = req.body as any;
    const email = String(b.email || "").trim().toLowerCase();
    const name = String(b.name || "").trim();
    const password = String(b.password || "");
    const password2 = String(b.password2 || "");
    const agree = !!b.agree;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply.code(400).send({ error: "Укажите корректный адрес электронной почты." });
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
      return reply.code(400).send({ error: "Пароль должен содержать не менее 8 символов, включая латинскую букву и цифру." });
    if (password !== password2) return reply.code(400).send({ error: "Пароли не совпадают" });
    if (!agree) return reply.code(400).send({ error: "Подтвердите согласие с документами." });
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) return reply.code(409).send({ error: "Аккаунт с таким адресом электронной почты уже существует." });
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({ data: { email, name: name || null, passwordHash, agreedAt: new Date() } });
    const token = randomToken();
    await prisma.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + WEEK) } });
    reply.setCookie(COOKIE, token, cookieOpts());
    return { ok: true, user: { id: user.id, email: user.email, name: user.name } };
  });

  app.post("/api/auth/login", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!rateLimit(`login:${ip}`, 10, 60000)) return reply.code(429).send({ error: "Слишком много попыток. Попробуйте позже." });
    const b = req.body as any;
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(password, user.passwordHash)))
      return reply.code(401).send({ error: "Неверный адрес электронной почты или пароль." });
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
    return { id: user.id, email: user.email, name: user.name };
  });

  app.post("/api/auth/forgot-password", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!rateLimit(`forgot:${ip}`, 3, 300000)) return reply.code(429).send({ error: "Слишком много попыток. Попробуйте позже." });
    const email = String((req.body as any).email || "").trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const raw = randomToken();
      await prisma.passwordResetToken.create({
        data: { tokenHash: hashToken(raw), userId: user.id, expiresAt: new Date(Date.now() + 3600000) },
      });
    }
    return { ok: true, message: "Восстановление пароля пока не настроено. Обратитесь в службу поддержки." };
  });

  app.post("/api/auth/reset-password", async (req, reply) => {
    const b = req.body as any;
    const token = String(b.token || "");
    const password = String(b.password || "");
    if (!token || password.length < 8) return reply.code(400).send({ error: "Проверьте введённые данные." });
    const rec = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!rec || rec.usedAt || rec.expiresAt < new Date()) return reply.code(400).send({ error: "Ссылка недействительна или срок её действия истёк." });
    await prisma.user.update({ where: { id: rec.userId }, data: { passwordHash: await hashPassword(password) } });
    await prisma.passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } });
    await prisma.session.deleteMany({ where: { userId: rec.userId } });
    return { ok: true };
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
