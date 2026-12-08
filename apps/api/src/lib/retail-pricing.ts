export type RetailPriceConfig = {
  markupPercent: number;
  maxMarkupPercent: number;
};

function parsePercent(value: string | undefined, fallback: number): number {
  if (value == null || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error("Retail pricing percentage must be numeric");
  return parsed;
}

export function getRetailPriceConfig(env: NodeJS.ProcessEnv = process.env): RetailPriceConfig {
  const markupPercent = parsePercent(env.ESIM_DEFAULT_MARKUP_PERCENT, 15);
  const maxMarkupPercent = parsePercent(env.ESIM_MAX_MARKUP_PERCENT, 30);
  if (markupPercent < 0 || markupPercent > maxMarkupPercent || maxMarkupPercent > 30) {
    throw new Error("Retail markup must be between 0 and the configured maximum (30%)");
  }
  return { markupPercent, maxMarkupPercent };
}

/** Calculates a customer-facing RUB price from FoxReload's RUB supplier price. */
export function calculateRetailPrice(
  supplierPrice: string | number,
  config: RetailPriceConfig = getRetailPriceConfig(),
): number {
  const raw = typeof supplierPrice === "number" ? String(supplierPrice) : supplierPrice.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error("Invalid supplier price");
  const supplierKopecks = Math.round(Number(raw) * 100);
  if (!Number.isSafeInteger(supplierKopecks) || supplierKopecks <= 0) {
    throw new Error("Invalid supplier price");
  }
  const multiplier = 1 + config.markupPercent / 100;
  const retailKopecks = Math.ceil(supplierKopecks * multiplier);
  // Whole-ruble pricing, rounded upward so the applied markup is never reduced.
  return Math.ceil(retailKopecks / 100);
}

export function applyRetailPricing<T extends { price: string | number }>(
  product: T,
  config: RetailPriceConfig = getRetailPriceConfig(),
): Omit<T, "price"> & { price: number } {
  return { ...product, price: calculateRetailPrice(product.price, config) };
}
