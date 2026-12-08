import type { SupplierOrder } from "./foxreload-fulfillment";

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

/** Normalize FoxReload order responses while requiring the stable local correlation key. */
export function normalizeFoxReloadOrderResponse(
  input: unknown,
  expectedIdempotencyKey: string,
): SupplierOrder | null {
  const root = record(input);
  if (!root) return null;
  const data = root.data;
  const candidates = Array.isArray(data) ? data : [data ?? input];
  for (const candidate of candidates) {
    const item = record(candidate);
    if (!item || typeof item.id !== "string" || !item.id.trim()) continue;
    if (item.idempotencyKey !== expectedIdempotencyKey) continue;
    if (typeof item.status !== "string" || !item.status.trim()) continue;
    return { id: item.id, status: item.status };
  }
  return null;
}

export function normalizeFoxReloadCreatedOrder(input: unknown): SupplierOrder {
  const root = record(input);
  const candidates = root && root.data !== undefined ? [root.data, input] : [input];
  for (const candidate of candidates) {
    const item = record(candidate);
    if (item && typeof item.id === "string" && item.id.trim() &&
        typeof item.status === "string" && item.status.trim()) {
      return { id: item.id, status: item.status };
    }
  }
  throw new Error("FoxReload create response did not contain a valid order");
}
