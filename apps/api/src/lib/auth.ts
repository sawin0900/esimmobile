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

const rate = new Map<string, { n: number; reset: number }>();
let rateCalls = 0;

export function rateLimit(key: string, limit = 10, windowMs = 60000): boolean {
  const now = Date.now();

  // Periodically remove expired entries to prevent unbounded memory growth.
  rateCalls++;
  if (rateCalls % 256 === 0) {
    for (const [storedKey, entry] of rate) {
      if (now > entry.reset) rate.delete(storedKey);
    }
  }

  const e = rate.get(key);
  if (!e || now > e.reset) {
    rate.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  if (e.n >= limit) return false;
  e.n++;
  return true;
}
