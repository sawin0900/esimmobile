export function buildCatalogUrl(base, filters = {}) {
  const params = new URLSearchParams();
  params.set("page", String(filters.page || 1));
  params.set("limit", String(filters.limit || 24));

  for (const key of ["q", "country", "scope", "type", "minGb", "maxGb", "minDays", "maxDays", "minPrice", "maxPrice", "sort"]) {
    const value = filters[key];
    if (typeof value === "string" && value.trim() && !(
      (key === "scope" && value === "all") ||
      (key === "type" && value === "all") ||
      (key === "sort" && value === "price-asc")
    )) {
      params.set(key, value.trim());
    }
  }

  return `${base}?${params.toString()}`;
}
