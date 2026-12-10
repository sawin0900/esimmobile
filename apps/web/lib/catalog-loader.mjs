export async function loadCatalog(fetcher, url, options = {}) {
  const response = await fetcher(url, { cache: "no-store", signal: options.signal });
  if (!response || !response.ok) {
    throw new Error("catalog-unavailable");
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("invalid-catalog-response");
  }

  if (!data || typeof data !== "object" || Array.isArray(data) || !Array.isArray(data.items)) {
    throw new Error("invalid-catalog-response");
  }

  const meta = {};
  if (Number.isFinite(data.fetched) && data.fetched >= 0) meta.fetched = data.fetched;
  if (Number.isFinite(data.excluded) && data.excluded >= 0) meta.excluded = data.excluded;
  for (const key of ["total", "catalogTotal", "page", "pageSize", "pageCount"]) {
    if (Number.isInteger(data[key]) && data[key] >= 0) meta[key] = data[key];
  }
  if (Array.isArray(data.countryCodes) && data.countryCodes.every((code) => typeof code === "string")) {
    meta.countryCodes = data.countryCodes;
  }
  if (Array.isArray(data.popularDestinationCodes) && data.popularDestinationCodes.every((code) => typeof code === "string")) {
    meta.popularDestinationCodes = data.popularDestinationCodes;
  }

  return {
    items: data.items,
    meta: Object.keys(meta).length > 0 ? meta : undefined,
  };
}
