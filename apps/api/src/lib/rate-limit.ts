import type { FastifyReply, FastifyRequest } from "fastify";

export interface RateLimitStore {
  /** Implementations shared across processes must consume a key atomically. */
  consume(key: string, limit: number, windowMs: number): Promise<boolean>;
}

type Entry = { count: number; expiresAt: number };

export function createInMemoryRateLimitStore(options: {
  now?: () => number;
  maxEntries?: number;
} = {}): RateLimitStore {
  const entries = new Map<string, Entry>();
  const now = options.now ?? Date.now;
  const maxEntries = options.maxEntries ?? 100_000;
  let lastCleanupAt = Number.NEGATIVE_INFINITY;

  if (!Number.isSafeInteger(maxEntries) || maxEntries < 1) {
    throw new RangeError("maxEntries must be a positive safe integer");
  }

  return {
    async consume(key, limit, windowMs) {
      if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isFinite(windowMs) || windowMs <= 0) {
        throw new RangeError("Rate-limit limit and window must be positive");
      }

      const currentTime = now();
      const entry = entries.get(key);
      if (entry && entry.expiresAt > currentTime) {
        if (entry.count >= limit) return false;
        entry.count += 1;
        return true;
      }

      if (entry) entries.delete(key);
      if (entries.size >= maxEntries) {
        if (currentTime - lastCleanupAt >= 1_000) {
          lastCleanupAt = currentTime;
          for (const [storedKey, storedEntry] of entries) {
            if (storedEntry.expiresAt <= currentTime) entries.delete(storedKey);
          }
        }
        if (entries.size >= maxEntries) {
          throw new Error("In-memory rate-limit store capacity reached");
        }
      }

      entries.set(key, { count: 1, expiresAt: currentTime + windowMs });
      return true;
    },
  };
}

/** Process-local by design; deployments needing cross-process limits must inject a shared adapter. */
export const defaultRateLimitStore = createInMemoryRateLimitStore();

export async function enforceRateLimit(
  request: FastifyRequest,
  reply: FastifyReply,
  store: RateLimitStore,
  key: string,
  limit: number,
  windowMs: number,
  limitedResponse: Record<string, unknown> = { error: "Слишком много попыток" },
): Promise<boolean> {
  try {
    const allowed = await store.consume(key, limit, windowMs);
    if (typeof allowed !== "boolean") throw new Error("Invalid rate-limit store response");
    if (allowed) return true;
    reply.code(429).send(limitedResponse);
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    request.log.error({ errorName }, "Rate-limit storage failed; rejecting request");
    reply.code(503).send({ error: "Сервис временно недоступен" });
  }
  return false;
}
