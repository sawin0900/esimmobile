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


export type RecommendedMarkup = {
  markupPercent: number;
  tier: "daily" | "small" | "medium" | "large" | "standard";
  label: string;
};

function positiveNumber(value: unknown): number | null {
  const number = typeof value === "number" || (typeof value === "string" && value.trim() !== "")
    ? Number(value)
    : NaN;
  return Number.isFinite(number) && number > 0 ? number : null;
}

/**
 * Admin-only recommendation. Daily-quota plans are priced by their validity,
 * not by the daily allowance as if it were the total bundle size.
 */
export function getRecommendedMarkup(
  internetGb: unknown,
  options: { name?: unknown; attributes?: Record<string, unknown> } = {},
): RecommendedMarkup {
  const attributes = options.attributes ?? {};
  const name = typeof options.name === "string" ? options.name : "";
  const dailyGb = positiveNumber(attributes.daily_quota_gb ?? attributes.internet_gb_per_day);
  const isDailyQuota = dailyGb !== null
    || /\/день(?:\s|$)|в\s+день|per\s+day|daily/i.test(name)
    || attributes.quota_period === "day"
    || attributes.data_limit_period === "day";
  const gb = positiveNumber(internetGb);
  if (isDailyQuota) {
    const days = positiveNumber(attributes.package_period_days)
      ?? positiveNumber(attributes.validity_days)
      ?? positiveNumber(attributes.duration_days);
    if (days === null) {
      return { markupPercent: 10, tier: "daily", label: "Дневной лимит · срок не указан, наценка 10%" };
    }
    if (days <= 3) return { markupPercent: 35, tier: "daily", label: "Дневной лимит · до 3 дней · 35%" };
    if (days <= 7) return { markupPercent: 25, tier: "daily", label: "Дневной лимит · до 7 дней · 25%" };
    if (days <= 15) return { markupPercent: 18, tier: "daily", label: "Дневной лимит · до 15 дней · 18%" };
    if (days <= 30) return { markupPercent: 10, tier: "daily", label: "Дневной лимит · до 30 дней · 10%" };
    if (days <= 90) return { markupPercent: 8, tier: "daily", label: "Дневной лимит · до 90 дней · 8%" };
    return { markupPercent: 5, tier: "daily", label: "Дневной лимит · более 90 дней · 5%" };
  }
  if (gb === null) {
    return { markupPercent: 85, tier: "standard", label: "Стандартный тариф · объём не указан" };
  }
  if (gb <= 3) return { markupPercent: 125, tier: "small", label: "Обычный пакет · до 3 ГБ" };
  if (gb <= 10) return { markupPercent: 85, tier: "medium", label: "Обычный пакет · 3–10 ГБ" };
  return { markupPercent: 52.5, tier: "large", label: "Обычный пакет · более 10 ГБ" };
}

/** Calculates an admin preview price only; the result is not published automatically. */
export function calculateRecommendedRetailPrice(
  supplierPrice: string | number,
  markupPercent: number,
): number {
  const raw = typeof supplierPrice === "number" ? String(supplierPrice) : supplierPrice.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw) || !Number.isFinite(markupPercent) || markupPercent < 0 || markupPercent > 200) {
    throw new Error("Invalid recommended retail price input");
  }
  const supplierKopecks = Math.round(Number(raw) * 100);
  if (!Number.isSafeInteger(supplierKopecks) || supplierKopecks <= 0) {
    throw new Error("Invalid supplier price");
  }
  return Math.ceil(Math.ceil(supplierKopecks * (1 + markupPercent / 100)) / 100);
}


export type PaymentMethod = "sbp" | "usdt_trc20" | "usdt_erc20";
export type PaymentAwarePrice = {
  paymentMethod: PaymentMethod;
  retailPrice: number;
  receivingFee: number;
  withdrawalFee: number;
  totalFees: number;
  netProfit: number;
  targetProfit: number;
  minimumPayment: number;
  maximumPayment: number;
  isWithinPaymentLimits: boolean;
};

function rubles(value: number): number {
  return Math.ceil((value - 1e-9) * 100) / 100;
}

/**
 * Admin-only price simulation. Assumes a separate withdrawal for each sale,
 * which is deliberately conservative; actual payout batching may lower costs.
 */
export function calculatePaymentAwarePrice(
  supplierPrice: string | number,
  markupPercent: number,
  paymentMethod: PaymentMethod = "sbp",
  usdtRubRate = 0,
): PaymentAwarePrice {
  const raw = typeof supplierPrice === "number" ? String(supplierPrice) : supplierPrice.trim();
  if (!/^\\d+(?:\\.\\d{1,2})?$/.test(raw) || !Number.isFinite(markupPercent) || markupPercent < 0 || markupPercent > 200) {
    throw new Error("Invalid payment-aware pricing input");
  }
  const cost = Number(raw);
  if (!Number.isFinite(cost) || cost <= 0 || cost > 10000000) throw new Error("Invalid supplier price");
  if (!["sbp", "usdt_trc20", "usdt_erc20"].includes(paymentMethod)) throw new Error("Unsupported payment method");
  if (paymentMethod !== "sbp" && (!Number.isFinite(usdtRubRate) || usdtRubRate <= 0 || usdtRubRate > 1000000)) {
    throw new Error("Для расчёта USDT укажите актуальный курс USDT/RUB");
  }

  const targetProfit = cost * markupPercent / 100;
  const minimumPayment = paymentMethod === "sbp" ? 10 : paymentMethod === "usdt_trc20" ? 400 : 10000;
  const maximumPayment = paymentMethod === "sbp" ? 50000 : 1000000;
  let retailPrice = Math.ceil(cost + targetProfit);
  let receivingFee = 0;
  let withdrawalFee = 0;
  let netProfit = 0;

  for (let i = 0; i < 10000; i += 1) {
    if (paymentMethod === "sbp") {
      receivingFee = rubles(retailPrice * 0.065 + 2);
      withdrawalFee = Math.max(30, rubles(retailPrice * 0.025 + 50));
    } else {
      const receiveFixedUsdt = paymentMethod === "usdt_trc20" ? 1 : 4;
      receivingFee = rubles(retailPrice * 0.03 + receiveFixedUsdt * usdtRubRate);
      withdrawalFee = rubles(retailPrice * 0.02 + 3.5 * usdtRubRate);
    }
    netProfit = rubles(retailPrice - cost - receivingFee - withdrawalFee);
    if (netProfit + 1e-7 >= targetProfit) break;
    retailPrice += 1;
  }
  return {
    paymentMethod,
    retailPrice,
    receivingFee,
    withdrawalFee,
    totalFees: rubles(receivingFee + withdrawalFee),
    netProfit,
    targetProfit: rubles(targetProfit),
    minimumPayment,
    maximumPayment,
    isWithinPaymentLimits: retailPrice >= minimumPayment && retailPrice <= maximumPayment,
  };
}
