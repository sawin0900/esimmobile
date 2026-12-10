export function loadCatalog<T = unknown>(
  fetcher: (input: string, init: { cache: "no-store"; signal?: AbortSignal }) => Promise<Response>,
  url: string,
  options?: { signal?: AbortSignal },
): Promise<{
  items: T[];
  meta?: {
    fetched?: number;
    excluded?: number;
    total?: number;
    catalogTotal?: number;
    page?: number;
    pageSize?: number;
    pageCount?: number;
    countryCodes?: string[];
    popularDestinationCodes?: string[];
  };
}>;
