export type CatalogProduct = {
  id: string;
  deliveryType: "esim";
  name: string;
  price: string | number;
  currency: string;
  quantity?: string | number;
  attributes: {
    internet_gb?: string | number;
    package_period_days: string | number;
    internet_unlimited?: boolean;
    data_usage_type?: string;
    country_code?: string;
    internet_description?: string;
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPositiveNumber(value: unknown): boolean {
  if (typeof value !== "number" && typeof value !== "string") return false;
  if (typeof value === "string" && value.trim() === "") return false;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0;
}

function isPositiveInteger(value: unknown): boolean {
  if (typeof value !== "number" && typeof value !== "string") return false;
  if (typeof value === "string" && value.trim() === "") return false;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0;
}

function isValidId(value: unknown): value is string {
  return typeof value === "string" &&
    value.length > 0 &&
    value.trim() === value &&
    !/[\/\\\u0000-\u001f\u007f]/.test(value);
}

export function extractCatalogItems(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (isRecord(data) && Array.isArray(data.items)) return data.items;
  throw new Error("Invalid catalog response");
}

export function isValidCatalogProduct(value: unknown): value is CatalogProduct {
  if (!isRecord(value) || !isValidId(value.id)) return false;
  if (value.deliveryType !== "esim") return false;
  if (typeof value.name !== "string" || value.name.trim() === "") return false;
  // Never publish supplier items that cannot currently be purchased.
  if (!isPositiveInteger(value.quantity)) return false;
  if (!isPositiveNumber(value.price)) return false;
  if (typeof value.currency !== "string" || value.currency.toUpperCase() !== "RUB") return false;
  if (!isRecord(value.attributes)) return false;
  if (!isPositiveInteger(value.attributes.package_period_days)) return false;

  const attributes = value.attributes;
  if (attributes.internet_unlimited !== undefined && typeof attributes.internet_unlimited !== "boolean") return false;
  if (attributes.data_usage_type !== undefined && typeof attributes.data_usage_type !== "string") return false;
  if (attributes.country_code != null && typeof attributes.country_code !== "string") return false;
  if (attributes.internet_description != null && typeof attributes.internet_description !== "string") return false;

  const hasInternetGb = isPositiveNumber(attributes.internet_gb);
  if (attributes.internet_gb != null && !hasInternetGb) return false;
  if (attributes.data_usage_type === "daily_limit_reduced") return hasInternetGb;
  return hasInternetGb || attributes.internet_unlimited === true;
}

export function filterCatalogProducts(items: unknown[]) {
  const products: CatalogProduct[] = [];
  const seen = new Set<string>();
  let excluded = 0;
  let duplicatesRemoved = 0;

  for (const item of items) {
    if (!isValidCatalogProduct(item)) {
      excluded += 1;
      continue;
    }
    if (seen.has(item.id)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(item.id);
    products.push(item);
  }

  return { products, excluded, duplicatesRemoved };
}
