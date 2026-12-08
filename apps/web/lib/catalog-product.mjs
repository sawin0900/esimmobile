import { isDailyLimitReduced, isUnlimited } from "./product-usage.mjs";

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveNumber(value) {
  if (typeof value !== "number" && typeof value !== "string") return false;
  if (typeof value === "string" && value.trim() === "") return false;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0;
}

export function isDisplayableCatalogProduct(product) {
  if (!isRecord(product) ||
    typeof product.id !== "string" ||
    product.id.length === 0 ||
    product.id.trim() !== product.id ||
    /[\/\\\u0000-\u001f\u007f]/.test(product.id) ||
    typeof product.name !== "string" ||
    product.name.trim() === "" ||
    !positiveNumber(product.price) ||
    typeof product.currency !== "string" ||
    product.currency.toUpperCase() !== "RUB" ||
    !isRecord(product.attributes)) return false;

  const attributes = product.attributes;
  if (!positiveNumber(attributes.package_period_days) ||
    !Number.isInteger(Number(attributes.package_period_days))) return false;
  if (attributes.internet_unlimited !== undefined && typeof attributes.internet_unlimited !== "boolean") return false;
  if (attributes.data_usage_type !== undefined && typeof attributes.data_usage_type !== "string") return false;
  if (attributes.country_code != null && typeof attributes.country_code !== "string") return false;
  if (attributes.internet_description != null && typeof attributes.internet_description !== "string") return false;

  const hasInternetGb = positiveNumber(attributes.internet_gb);
  if (attributes.internet_gb != null && !hasInternetGb) return false;
  if (isDailyLimitReduced(attributes)) return hasInternetGb;
  return hasInternetGb || isUnlimited(attributes);
}
