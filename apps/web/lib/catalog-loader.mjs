export async function loadCatalog(fetcher, url) {
  const response = await fetcher(url, { cache: "no-store" });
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

  return {
    items: data.items,
    meta: Object.keys(meta).length > 0 ? meta : undefined,
  };
}
