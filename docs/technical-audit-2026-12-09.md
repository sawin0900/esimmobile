# eSIM Mobile technical audit — 2026-12-09

Scope: the GitHub `main` branch, API routes, FoxReload and Pally integrations, webhook processing, authentication, Prisma schema/migrations, storefront checkout code, and GitHub Actions. This is a source-code and CI audit; it is not a live production test. The status below was refreshed against `main` on 2026-12-10 after Pally refund support and its follow-up review guard were merged.

## Changes made during this audit

- Fastify now trusts forwarded client addresses only from loopback proxies (`127.0.0.1` and `::1`). The API is bound to loopback and is reached through the local Next.js proxy. This prevents every visitor from being counted as the same loopback IP by the in-memory rate limiter. A regression test covers forwarded client IP handling.
- eSIM completion now checks that the supplier-delivered product IDs and summed quantities exactly match the paid local order before saving activation data. Mismatch goes to manual review; no eSIM is delivered to the wrong order. Regression tests cover product and quantity mismatches.
- Pally API requests now have a bounded 20-second timeout and return a gateway-timeout error instead of waiting indefinitely. A regression test covers the timeout.
- Browser session tokens are now stored as SHA-256 hashes. Existing plaintext session rows are upgraded to hashes on the first authenticated request, and logout accepts both formats during the transition.
- Auth and profile request handlers now reject malformed bodies and bound email, name, password and reset-token lengths.
- Registration now uses a pending-registration and email-verification flow. New users are created only after the mailbox owner opens a one-time, expiring token and chooses a password; the initial registration request cannot choose the password. Existing and new email addresses receive the same generic HTTP 202 response. Tests cover response equality, token expiry/reuse, concurrent verification, and the password ownership boundary.
- Password-reset email delivery is asynchronous relative to the HTTP response, and reset tokens are read from the URL fragment rather than sent as query parameters. Existing valid reset links are not invalidated by repeated requests.
- Supplier categories, full catalog, product details and search results now use short-lived TTL caches with concurrent-request coalescing. Public search and product-detail requests have per-IP rate limits.
- CI runs `pnpm audit --audit-level=moderate` in addition to clean-PostgreSQL migrations, schema parity, API/web tests, and workspace builds. The dependency audit was remediated for the advisories found during this audit.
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
- The payment callback signature is checked using the documented Pally MD5 formula with constant-time comparison. A SUCCESS callback is not enough by itself: the API fetches the stored bill status from Pally and compares status, order ID, amount and currency before marking the local payment paid.
- Transaction IDs are unique in the database; repeat callbacks for the same transaction do not perform a second state transition.
- The separate refund receiver verifies the documented form-urlencoded MD5 signature, fetches the remote refund status, and compares refund ID, payment entity, amount and currency before changing local state.
- A full refund moves a paid payment/order to refunded. Partial refunds move to manual review. A repeat of the same refund ID is idempotent; a distinct refund ID after a completed refund is explicitly routed to manual review.
- Refund creation is not automated. Pally refund API activation may require provider support; no live refund has been created or tested.
- Pally outbound requests now have a 20-second timeout.

## Remaining items / operational blockers

1. **Production provider configuration is not verifiable from repository source.** The GitHub connection used for this audit cannot read GitHub repository webhook settings, GitHub Actions secrets, Pally merchant dashboard settings, FoxReload dashboard webhook registrations, or the VPS environment. Therefore this audit does not claim that production callbacks, API credentials, allowlists, or secrets are configured.
2. **Fulfillment worker is intentionally not scheduled.** The protected endpoint `POST /api/internal/fulfillment/run` can create supplier orders and debit the FoxReload balance. The setup guide explicitly forbids scheduling or calling it without separate owner approval. Automatic eSIM delivery therefore remains an operational step, not something established by this source audit.
3. **Rate limiting is process-local.** The current in-memory limiter resets on process restart and does not coordinate across multiple API instances. Loopback proxy IP resolution is fixed, but a multi-instance deployment should use a shared limiter (for example PostgreSQL or Redis) and add a per-account limit for authentication/checkout. Confirm production process topology and available services before choosing a backend.
4. **Request schemas:** authentication and profile handlers now reject malformed bodies and bound field lengths, but still use manual parsing rather than strict shared schemas. Move to explicit request schemas before expanding the public API surface.
5. **Production database rollout:** CI validates the complete migration chain against a fresh PostgreSQL database. It does not prove that the existing production database matches the baseline migration. Follow `docs/database-migration-rollout.md`; do not run the baseline against an existing populated database without a verified backup, schema comparison and explicit rollout approval.
6. **Health endpoint scope:** `/health` confirms that the API process responds; it is not a database, FoxReload, Pally, mail-delivery or fulfillment health check.
7. **Email recovery and delivery:** password reset and email verification require valid SMTP environment settings. The repository intentionally contains placeholders, not credentials. SMTP delivery, SPF, DKIM and DMARC are not verified by CI.
8. **Legal and seller configuration:** privacy, retention, cross-border data transfer, seller identity, refund and consumer-facing terms still require final real-world review; source code cannot establish legal compliance.

## Automation results

- The latest main commit after PR #79 is `d5f2784ad1069ff258ce02acb74a315515c6700c`. Its GitHub Actions CI and CodeQL workflows both completed successfully.
- CodeQL workflow is enabled. A successful workflow run is not, by itself, proof that the repository has zero alerts; review the repository Security / Code scanning alerts page.
- Dependabot GitHub Actions update job completed successfully.
- The first npm/pnpm Dependabot update job failed because pnpm's minimum-release-age policy rejected recently published dependency versions (the log explicitly identifies `nodemailer`). This is a release-age/install-policy conflict, not evidence of a reported CVE. Re-run after the affected releases pass the configured age window; do not disable the release-age protection just to force an update.

## Safety boundary

This audit does not enable checkout, register provider webhooks, call supplier order/payment endpoints, run fulfillment, change production secrets, apply production migrations, or deploy to the VPS.


## Follow-up source review — 2026-12-10

This follow-up was checked against the current `main` source after PR #85. It remains a repository review only; no VPS, provider dashboard, production database, DNS, mailbox, or GitHub Actions secret values were accessed.

### Additional controls confirmed in source

- API logger redacts authorization, proxy authorization, cookies, provider API keys/tokens, webhook signature headers, and response Set-Cookie values.
- Browser session cookies are HttpOnly, Secure, SameSite=Lax, and scoped to the root path. Session expiry is checked server-side by authenticated routes.
- Admin route families reviewed (overview, user management, payment-provider settings, ENOT settings, and reconciliation) independently validate the session, expiry, and ADMIN_EMAILS allowlist; responses set Cache-Control: no-store, private.
- Admin user block/unblock actions write an audit-log record; blocking also revokes the target user's sessions. Self-block and blocking an allowlisted administrator are rejected.
- eSIM activation payloads use AES-256-GCM with a fresh 12-byte IV and an authentication tag. The key must be a 32-byte hexadecimal server secret.
- The Next.js configuration sets nosniff, DENY framing, Referrer-Policy, Permissions-Policy, and HSTS headers, and proxies API requests to loopback. The robots route disallows crawling while the site remains draft.
- CI applies migrations to a fresh PostgreSQL 16 service, checks schema parity, runs API and web tests, builds workspaces, and runs pnpm audit. CodeQL runs the security-extended JavaScript/TypeScript suite on pull requests and main pushes.

### Findings requiring follow-up

1. **Cross-process rate limiting remains unresolved pending topology evidence.** Registration, verification/resend, login, password recovery, checkout, catalog and support limits now use an async atomic-store contract with a bounded in-memory single-process default; storage errors reject requests with 503. A shared backend must not be selected until the actual production process/replica topology and available services are known.
2. **Email sender validation is not proven.** Source configures SMTP transport timeouts and sends verification/reset links, but does not establish that production SMTP credentials, SPF, DKIM, DMARC, mailbox ownership, or end-to-end delivery are correct. Verify with a controlled mailbox after server-side configuration.
3. **CSP is not configured in the inspected Next.js headers.** Do not add a restrictive policy without testing the production Next.js build and all required script/style sources; first inventory inline scripts, image/font hosts, and any payment/provider redirects.
4. **Admin authorization is duplicated across route modules.** The reviewed implementations currently enforce the same session/expiry/email allowlist checks. Consolidating them into one shared guard may reduce drift, but should be a separate tested refactor rather than an unverified bulk edit.
5. **Session revocation and account security need full route-level tests.** Source review confirms cookie flags and server-side expiry checks; production TLS termination, cookie behavior behind the reverse proxy, session revocation after password reset, and actual browser flows remain unverified outside CI.
6. **Production-only security remains unknown.** Firewall exposure, reverse-proxy access controls, TLS certificate chain/renewal, secrets permissions, database and backup locations, log retention, deletion jobs, and cross-border processing cannot be established from repository source.
7. **No security-alert zero-count claim.** Successful CodeQL workflow execution proves the analysis job completed, not that the repository has no open code-scanning alerts. Review the Security / Code scanning alerts page separately.

### Current safe state

- Keep `PALLY_CHECKOUT_ENABLED=false`, `NEXT_PUBLIC_CHECKOUT_ENABLED=false`, and any ENOT checkout flag disabled.
- Do not register provider callbacks, start the fulfillment worker, call the internal fulfillment endpoint, create supplier orders, debit supplier balance, perform live refunds, run production migrations, or deploy as part of this review.
- Resolve the legal sales model and production operational checks before enabling public sales.
