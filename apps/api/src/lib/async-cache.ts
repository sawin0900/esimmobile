export function createAsyncTtlCache<T>(load: () => Promise<T>, ttlMs: number) {
  let cached: { value: T; expiresAt: number } | null = null;
  let pending: Promise<T> | null = null;

  return async function getCached(): Promise<T> {
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    if (pending) return pending;

    pending = load()
      .then(value => {
        cached = { value, expiresAt: Date.now() + ttlMs };
        return value;
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  };
}


export function createAsyncStaleTtlCache<T>(
  load: () => Promise<T>,
  ttlMs: number,
  options: { errorTtlMs?: number; maxStaleMs?: number } = {},
) {
  const errorTtlMs = Math.max(1000, options.errorTtlMs ?? 60_000);
  const maxStaleMs = Math.max(0, options.maxStaleMs ?? 24 * 60 * 60_000);
  const maxRetryAfterMs = 15 * 60_000;
  let cached: { value: T; expiresAt: number; staleUntil: number } | null = null;
  let pending: Promise<T> | null = null;
  let failure: { error: unknown; retryAt: number } | null = null;
  const retryDelay = (error: unknown) => {
    if (error && typeof error === "object" && "retryAfter" in error) {
      const value = (error as { retryAfter?: unknown }).retryAfter;
      if (typeof value === "string" && value.trim()) {
        const seconds = Number(value);
        const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - Date.now();
        if (Number.isFinite(delay) && delay > 0) return Math.min(Math.max(1000, delay), maxRetryAfterMs);
      }
    }
    return errorTtlMs;
  };
  return async function getCached(): Promise<T> {
    const now = Date.now();
    if (cached && cached.expiresAt > now) return cached.value;
    if (pending) return pending;
    if (failure && failure.retryAt > now) {
      if (cached && cached.staleUntil > now) return cached.value;
      throw failure.error;
    }
    const task = load().then(value => {
      const loadedAt = Date.now();
      cached = { value, expiresAt: loadedAt + ttlMs, staleUntil: loadedAt + ttlMs + maxStaleMs };
      failure = null;
      return value;
    }).catch(error => {
      failure = { error, retryAt: Date.now() + retryDelay(error) };
      if (cached && cached.staleUntil > Date.now()) return cached.value;
      throw error;
    }).finally(() => { pending = null; });
    pending = task;
    return task;
  };
}

export function createAsyncKeyedTtlCache<T>(
  load: (key: string) => Promise<T>,
  ttlMs: number,
  maxEntries = 128,
) {
  const cache = new Map<string, { value: T; expiresAt: number }>();
  const pending = new Map<string, Promise<T>>();
  const capacity = Math.max(1, Math.floor(maxEntries));

  return async function getCached(key: string): Promise<T> {
    const cached = cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      cache.delete(key);
      cache.set(key, cached);
      return cached.value;
    }
    if (cached) cache.delete(key);

    const inFlight = pending.get(key);
    if (inFlight) return inFlight;

    const task = load(key)
      .then(value => {
        cache.set(key, { value, expiresAt: Date.now() + ttlMs });
        while (cache.size > capacity) {
          const oldest = cache.keys().next().value;
          if (oldest === undefined) break;
          cache.delete(oldest);
        }
        return value;
      })
      .finally(() => {
        pending.delete(key);
      });
    pending.set(key, task);
    return task;
  };
}
