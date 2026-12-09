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
