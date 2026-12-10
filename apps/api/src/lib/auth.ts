import { hash, verify } from "@node-rs/argon2";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

const ARGON = { memoryCost: 19456, timeCost: 2, outputLen: 32, parallelism: 1 };

export async function hashPassword(pw: string) {
  return hash(pw, ARGON);
}
export async function verifyPassword(pw: string, hashed: string) {
  return verify(hashed, pw, ARGON);
}
export function randomToken() {
  return crypto.randomBytes(32).toString("hex");
}
export function hashToken(t: string) {
  return crypto.createHash("sha256").update(t).digest("hex");
}

/** Store only a one-way hash of browser session tokens in the database. */
export async function createSession(userId: string, expiresAt: Date): Promise<string> {
  const token = randomToken();
  await prisma.session.create({ data: { token: hashToken(token), userId, expiresAt } });
  return token;
}

/** Supports one-time migration of legacy plaintext session rows. */
export async function findSession(token: string) {
  const tokenHash = hashToken(token);
  const hashedSession = await prisma.session.findUnique({
    where: { token: tokenHash },
    include: { user: true },
  });
  if (hashedSession) return hashedSession;

  const legacySession = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!legacySession) return null;

  return prisma.session.update({
    where: { id: legacySession.id },
    data: { token: tokenHash },
    include: { user: true },
  });
}

export async function deleteSession(token: string) {
  return prisma.session.deleteMany({
    where: { token: { in: [hashToken(token), token] } },
  });
}
