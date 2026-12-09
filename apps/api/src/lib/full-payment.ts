/** Exact, fail-closed comparison of gross payment and order totals in major currency units. */
export function isFullPayment(orderTotal: string | null, paymentAmount: string | null): boolean {
  const toMinorUnits = (value: string | null): bigint | null => {
    if (value === null || !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
    const [whole, fraction = ""] = value.trim().split(".");
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  };
  const expected = toMinorUnits(orderTotal);
  const paid = toMinorUnits(paymentAmount);
  return expected !== null && paid !== null && expected > 0n && paid === expected;
}
