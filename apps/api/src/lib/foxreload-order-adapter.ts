import type { FoxReloadEsimOrder } from "./esim-secrets";
import type { SupplierOrder } from "./foxreload-fulfillment";

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

/** Normalize FoxReload list responses while requiring exact local correlation. */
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

export function normalizeFoxReloadOrderDetails(input: unknown): FoxReloadEsimOrder {
  const root = record(input);
  const candidate = root?.data ?? input;
  const order = record(candidate);
  if (!order || typeof order.id !== "string" || !Array.isArray(order.items)) {
    throw new Error("FoxReload order detail response is malformed");
  }
  return order as unknown as FoxReloadEsimOrder;
}
