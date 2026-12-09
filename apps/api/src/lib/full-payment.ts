function toMinorUnits(value: string | null): bigint | null {
  if (value === null || !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

/** Exact, fail-closed comparison of gross payment and order totals in major currency units. */
export function isFullPayment(orderTotal: string | null, paymentAmount: string | null): boolean {
  const expected = toMinorUnits(orderTotal);
  const paid = toMinorUnits(paymentAmount);
  return expected !== null && paid !== null && expected > 0n && paid === expected;
}

/** Exact, fail-closed check that a refund covers at least the original payment. */
export function isAtLeastAmount(refundAmount: string | null, originalAmount: string | null): boolean {
  const refund = toMinorUnits(refundAmount);
  const original = toMinorUnits(originalAmount);
  return refund !== null && original !== null && refund > 0n && original > 0n && refund >= original;
}
