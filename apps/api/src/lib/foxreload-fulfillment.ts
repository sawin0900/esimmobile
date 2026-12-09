export type FulfillmentOrder = {
  id: string;
  status: string;
  paymentStatus: string;
  orderTotal: string | null;
  paymentAmount: string | null;
  productId: string | null;
  quantity: number;
  foxReloadOrderId: string | null;
  fulfillmentStatus: string;
};

export type SupplierOrder = { id: string; status: string };

export type FoxReloadFulfillmentDependencies = {
  getLocalOrder(orderId: string): Promise<FulfillmentOrder | null>;
  /** Atomic compare-and-set: NOT_STARTED -> CREATING. */
  claimCreation(orderId: string): Promise<boolean>;
  findSupplierOrderByIdempotencyKey(key: string): Promise<SupplierOrder | null>;
  createSupplierOrder(input: { idempotencyKey: string; items: Array<{ itemId: string; quantity: number }> }): Promise<SupplierOrder>;
  /** Persist supplier ID before any balance-impacting request. */
  saveSupplierOrderId(orderId: string, supplierOrderId: string): Promise<void>;
  /** Atomic compare-and-set: ORDER_CREATED -> PAYING. */
  claimSupplierPayment(orderId: string): Promise<boolean>;
  paySupplierOrder(supplierOrderId: string): Promise<unknown>;
  markState(orderId: string, state: string, safeError?: string): Promise<void>;
};

export type FulfillmentResult =
  | { state: "NOT_PAID" | "NOT_READY" | "IN_PROGRESS" | "CREATE_REVIEW" | "PAYMENT_REVIEW" }
  | { state: "ORDER_CREATED"; supplierOrderId: string }
  | { state: "SUPPLIER_PAID"; supplierOrderId: string };

/**
 * Safe, retry-conscious FoxReload fulfillment coordinator.
 *
 * It requires an already-confirmed Pally payment. Ambiguous supplier create/pay
 * outcomes are deliberately parked for reconciliation instead of blindly retried.
 * All network and persistence effects are injected; tests use mocks.
 */
export async function fulfillPaidOrder(
  orderId: string,
  deps: FoxReloadFulfillmentDependencies,
): Promise<FulfillmentResult> {
  const order = await deps.getLocalOrder(orderId);
  if (!order) throw new Error("Local order not found");
  if (order.paymentStatus !== "PAID" || order.status !== "paid") return { state: "NOT_PAID" };
  // A PAID flag alone is insufficient: the recorded provider payment must cover
  // the complete server-calculated order total before any supplier order is created.
  const toCents = (value: string | null) => {
    if (value === null || !/^\\d+(?:\\.\\d{1,2})?$/.test(value.trim())) return null;
    const [whole, fraction = ""] = value.trim().split(".");
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  };
  const expectedTotal = toCents(order.orderTotal);
  const confirmedAmount = toCents(order.paymentAmount);
  if (expectedTotal === null || confirmedAmount === null || expectedTotal <= 0n || confirmedAmount !== expectedTotal) {
    await deps.markState(orderId, "PAYMENT_REVIEW", "Confirmed payment does not exactly match the full order total");
    return { state: "PAYMENT_REVIEW" };
  }
  if (!order.productId || !Number.isInteger(order.quantity) || order.quantity < 1) {
    await deps.markState(orderId, "NOT_READY", "Missing product snapshot");
    return { state: "NOT_READY" };
  }
  if (["CREATING", "CREATE_UNKNOWN", "CREATE_REVIEW"].includes(order.fulfillmentStatus)) {
    // A worker may have stopped after sending the create request. Reconcile
    // manually rather than risk creating a second supplier order.
    return { state: "CREATE_REVIEW" };
  }
  if (["PAYING", "PAYMENT_UNKNOWN", "PAYMENT_REVIEW"].includes(order.fulfillmentStatus)) {
    // A worker may have stopped after FoxReload charged the balance.
    // Never retry a potentially successful balance debit automatically.
    return { state: "PAYMENT_REVIEW" };
  }
  if (order.fulfillmentStatus === "SUPPLIER_PAID") {
    return order.foxReloadOrderId
      ? { state: "SUPPLIER_PAID", supplierOrderId: order.foxReloadOrderId }
      : { state: "NOT_READY" };
  }

  let supplierOrderId = order.foxReloadOrderId;
  let remote: SupplierOrder | null = null;
  if (!supplierOrderId) {
    const claimed = await deps.claimCreation(orderId);
    if (!claimed) return { state: "IN_PROGRESS" };

    try {
      // Reconcile by stable local ID before creating, including after process restarts.
      remote = await deps.findSupplierOrderByIdempotencyKey(order.id);
      if (!remote) {
        remote = await deps.createSupplierOrder({
          idempotencyKey: order.id,
          items: [{ itemId: order.productId, quantity: order.quantity }],
        });
      }
      if (!remote || typeof remote.id !== "string" || !remote.id.trim()) {
        throw new Error("Supplier returned an invalid order identifier");
      }
    } catch {
      await deps.markState(orderId, "CREATE_UNKNOWN", "Supplier order creation outcome requires reconciliation");
      return { state: "CREATE_REVIEW" };
    }

    supplierOrderId = remote.id;
    await deps.saveSupplierOrderId(orderId, supplierOrderId);
    await deps.markState(orderId, "ORDER_CREATED");
  } else {
    try {
      // Re-read supplier state before any balance-impacting request. A local
      // ID alone is not proof that the supplier order remains unpaid.
      remote = await deps.findSupplierOrderByIdempotencyKey(order.id);
      if (!remote || remote.id !== supplierOrderId) {
        await deps.markState(orderId, "PAYMENT_REVIEW", "Supplier order could not be safely reconciled before payment");
        return { state: "PAYMENT_REVIEW" };
      }
    } catch {
      await deps.markState(orderId, "PAYMENT_REVIEW", "Supplier order status could not be verified before payment");
      return { state: "PAYMENT_REVIEW" };
    }
  }

  // Fail closed: only a newly created, unpaid supplier order is eligible for
  // the balance debit. Unknown, paid, completed or other statuses need review.
  if (!remote || remote.status.trim().toLowerCase() !== "created") {
    await deps.markState(orderId, "PAYMENT_REVIEW", "Supplier order is not confirmed in the created state");
    return { state: "PAYMENT_REVIEW" };
  }

  const claimedPayment = await deps.claimSupplierPayment(orderId);
  if (!claimedPayment) return { state: "IN_PROGRESS" };

  let paymentResult: unknown;
  try {
    paymentResult = await deps.paySupplierOrder(supplierOrderId);
  } catch {
    // A timeout may happen after FoxReload charged the balance. Never auto-repeat.
    await deps.markState(orderId, "PAYMENT_UNKNOWN", "Supplier payment outcome requires reconciliation");
    return { state: "PAYMENT_REVIEW" };
  }

  // HTTP success alone is not proof that the supplier balance debit succeeded.
  const paymentStatus = paymentResult && typeof paymentResult === "object" &&
    !Array.isArray(paymentResult) && "status" in paymentResult &&
    typeof paymentResult.status === "string"
    ? paymentResult.status.trim().toLowerCase()
    : "";
  if (paymentStatus !== "paid") {
    await deps.markState(orderId, "PAYMENT_UNKNOWN", "Supplier payment response did not confirm a paid state");
    return { state: "PAYMENT_REVIEW" };
  }

  await deps.markState(orderId, "SUPPLIER_PAID");
  return { state: "SUPPLIER_PAID", supplierOrderId };
}
