/**
 * Validate browser-supplied Origin headers for state-changing API requests.
 * Requests without Origin are left for server-to-server clients (e.g. webhooks).
 */
export function isAllowedRequestOrigin(
  suppliedOrigin: string,
  appUrl: string | undefined,
): boolean {
  if (!suppliedOrigin || suppliedOrigin === "null") return false;

  try {
    const supplied = new URL(suppliedOrigin);
    const configured = new URL(appUrl || "https://esimmobile.ru");
    if (supplied.username || supplied.password || configured.username || configured.password) return false;
    return supplied.origin === configured.origin &&
      (supplied.protocol === "https:" || supplied.hostname === "localhost" ||
        supplied.hostname === "127.0.0.1" || supplied.hostname === "[::1]");
  } catch {
    return false;
  }
}
