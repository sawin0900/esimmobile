/**
 * Header paths that must never appear in Fastify/Pino request or response logs.
 * Keep this list centralized so new credential headers can be added consistently.
 */
export const API_LOG_REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.proxy-authorization",
  "req.headers.cookie",
  "req.headers['x-api-key']",
  "req.headers['x-api-token']",
  "req.headers['x-webhook-signature']",
  "req.headers['x-api-sha256-signature']",
  "res.headers['set-cookie']",
];

/** Disable logging only when explicitly requested; otherwise always redact credentials. */
export function createApiLoggerOptions(enabled = true) {
  if (!enabled) return false;
  return {
    redact: {
      paths: [...API_LOG_REDACT_PATHS],
      censor: "[REDACTED]",
    },
  };
}
