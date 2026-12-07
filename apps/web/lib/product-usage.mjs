function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveNumber(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function isDailyLimitReduced(attributes) {
  return isRecord(attributes) && attributes.data_usage_type === "daily_limit_reduced";
}

export function isUnlimited(attributes) {
  return isRecord(attributes) &&
    attributes.internet_unlimited === true &&
    !isDailyLimitReduced(attributes);
}

export function trafficLabel(attributes) {
  if (!isRecord(attributes)) return "";
  const gb = positiveNumber(attributes.internet_gb);

  if (isDailyLimitReduced(attributes)) {
    return gb === null ? "" : `${gb} ГБ/день; после достижения дневного лимита скорость снижается`;
  }
  if (isUnlimited(attributes)) {
    return gb === null ? "Безлимитный интернет" : `${gb} ГБ/день на высокой скорости`;
  }
  return gb === null ? "" : `${gb} ГБ`;
}
