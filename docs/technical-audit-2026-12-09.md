# eSIM Mobile technical audit — 2026-12-09

Scope: the GitHub `main` branch, API routes, FoxReload and Pally integrations, webhook processing, authentication, Prisma schema/migrations, storefront checkout code, and GitHub Actions. This is a source-code and CI audit; it is not a live production test.

## Changes made during this audit

- Fastify now trusts forwarded client addresses only from loopback proxies (`127.0.0.1` and `::1`). The API is bound to loopback and is reached through the local Next.js proxy. This prevents every visitor from being counted as the same loopback IP by the in-memory rate limiter. A regression test covers forwarded client IP handling.
- eSIM completion now checks that the supplier-delivered product IDs and summed quantities exactly match the paid local order before saving activation data. Mismatch goes to manual review; no eSIM is delivered to the wrong order. Regression tests cover product and quantity mismatches.
- Pally API requests now have a bounded 20-second timeout and return a gateway-timeout error instead of waiting indefinitely. A regression test covers the timeout.
- Browser session tokens are now stored as SHA-256 hashes. Existing plaintext session rows are upgraded to hashes on the first authenticated request, and logout accepts both formats during the transition.
- Auth and profile request handlers now reject malformed bodies and bound email, name, password and reset-token lengths.
- Supplier categories, full catalog, product details and search results now use short-lived TTL caches with concurrent-request coalescing. Public search and product-detail requests have per-IP rate limits.
- CI now runs `pnpm audit --audit-level=moderate` in addition to the existing clean-PostgreSQL migration, schema-parity, API/web tests, and workspace build. The first dependency scan found six advisories (four high, two moderate). Overrides now pin PostCSS 8.5.34, deepmerge-ts 8.0.2 and effect 3.22.1; the lockfile was regenerated in GitHub Actions. The moderate-and-higher audit now passes with no remaining advisories at those severities.
- CodeQL and Dependabot automation were added. CodeQL uses the JavaScript/TypeScript security-extended query suite. Dependabot checks the pnpm workspace and GitHub Actions weekly.

## Integration review

### FoxReload

- API calls use the `X-API-Key` header and HTTPS provider base URL; order requests have a 20-second timeout.
- The webhook verifies HMAC-SHA256 over the timestamp and exact raw request body, rejects timestamps outside a five-minute window, and compares signatures in constant time.
- Webhook event IDs are persisted with a unique primary key. Duplicate deliveries are acknowledged; storage failures return a retryable 503.
- The receiver strips activation codes, ICCIDs and fulfillment notes from the general webhook JSON record.
- Fulfillment requires a locally confirmed Pally payment, uses a stable local order ID as supplier idempotency key, persists the supplier order ID before requesting supplier payment, and parks ambiguous create/payment outcomes for manual reconciliation instead of blindly retrying a possible balance debit.
- Completion processing re-fetches the supplier order, verifies remote/local order correlation and paid state, validates delivered product and quantity, and encrypts activation data using AES-256-GCM before database persistence.

### Pally

- Checkout is gated by `PALLY_CHECKOUT_ENABLED`; the public purchase panel is separately gated by `NEXT_PUBLIC_CHECKOUT_ENABLED`.
- Checkout reads the product and RUB price server-side; the browser does not set the payment amount.
- Checkout requires an authenticated session and an `Idempotency-Key`. An ambiguous bill-creation result is retained for reconciliation instead of automatically creating another bill.
- The callback signature is checked using the documented Pally MD5 formula with constant-time comparison. A SUCCESS callback is not enough by itself: the API fetches the stored bill status from Pally and compares status, order ID, amount and currency before marking the local payment paid.
- Transaction IDs are unique in the database; repeat callbacks for the same transaction do not perform a second state transition.
- Pally outbound requests now have a 20-second timeout.

## Remaining items / operational blockers

1. **Production provider configuration is not verifiable from repository source.** The GitHub connection used for this audit cannot read GitHub repository webhook settings, GitHub Actions secrets, Pally merchant dashboard settings, FoxReload dashboard webhook registrations, or the VPS environment. Therefore this audit does not claim that production callbacks, API credentials, allowlists, or secrets are configured.
2. **Fulfillment worker is intentionally not scheduled.** The protected endpoint `POST /api/internal/fulfillment/run` can create supplier orders and debit the FoxReload balance. The setup guide explicitly forbids scheduling or calling it without separate owner approval. Automatic eSIM delivery therefore remains an operational step, not something established by this source audit.
3. **Rate limiting is process-local.** The current in-memory limiter resets on process restart and does not coordinate across multiple API instances. Loopback proxy IP resolution is fixed, but a multi-instance deployment should use a shared limiter (for example PostgreSQL or Redis) and add a per-account limit for authentication/checkout.
4. **Request schemas:** authentication and profile handlers now reject malformed bodies and bound field lengths, but still use manual parsing rather than strict shared schemas. Move to explicit request schemas before expanding the public API surface.
5. **Production database rollout:** CI validates the complete migration chain against a fresh PostgreSQL database. It does not prove that the existing production database matches the baseline migration. Follow `docs/database-migration-rollout.md`; do not run the baseline against an existing populated database without a verified backup, schema comparison and explicit rollout approval.
7. **Health endpoint scope:** `/health` confirms that the API process responds; it is not a database, FoxReload, Pally, mail-delivery or fulfillment health check.
8. **Email recovery:** password reset requires valid SMTP environment settings. The repository intentionally contains placeholders, not credentials.
9. **Legal and seller configuration:** privacy, retention, cross-border data transfer, seller identity, refund and consumer-facing terms still require final real-world review; source code cannot establish legal compliance.

## Automation results

- CodeQL workflow is enabled and its first scan completed successfully on the initial security-automation commit. A successful workflow run is not, by itself, proof that the repository has zero alerts; review the repository Security / Code scanning alerts page.
- Dependabot GitHub Actions update job completed successfully.
- The first npm/pnpm Dependabot update job failed because pnpm's minimum-release-age policy rejected recently published dependency versions (the log explicitly identifies `nodemailer`). This is a release-age/install-policy conflict, not evidence of a reported CVE. Re-run after the affected releases pass the configured age window; do not disable the release-age protection just to force an update.
- The CI run on commit `af769a5` passed the moderate-and-higher dependency audit, fresh PostgreSQL migrations, schema parity, API tests, web tests and all workspace builds. CodeQL also completed successfully on that commit. The CI and lockfile-sync workflows now support an explicit CI dispatch after a bot-generated lockfile commit.

## Safety boundary

This audit does not enable checkout, register provider webhooks, call supplier order/payment endpoints, run fulfillment, change production secrets, apply production migrations, or deploy to the VPS.
