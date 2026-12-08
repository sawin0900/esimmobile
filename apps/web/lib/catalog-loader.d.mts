export function loadCatalog<T = unknown>(
  fetcher: (input: string, init: { cache: "no-store" }) => Promise<Response>,
  url: string,
): Promise<{
  items: T[];
  meta?: { fetched?: number; excluded?: number };
}>;
