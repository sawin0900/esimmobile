# eSIM Mobile admin panel

## Access control

The admin panel is served at `/admin`. Access is checked on the API, not merely in the browser. The API requires a valid `esim_session` cookie and an exact email match against the server-side comma-separated `ADMIN_EMAILS` environment variable.

Example deployment value (configure privately on the server; do not commit a real address):

```dotenv
ADMIN_EMAILS=store-owner@example.com
```

If `ADMIN_EMAILS` is empty, no account has admin access. There is no default admin user and customer registration never grants admin rights. Admin endpoints return 401 without a valid session and 403 for a signed-in non-admin user.

## Current read-only modules

- Overview: users, orders, payments, paid amount, eSIM profiles, order/fulfillment states, recent orders and payments, webhook issue counts.
- Orders: customer, product snapshot, order/payment/fulfillment states, supplier order reference and safe error text.
- Payments: Pally bill and transaction references, amount, currency, status and timestamps.
- Users: email/name, registration and consent timestamps, order count. Password hashes and sessions are never returned.
- eSIM inventory: profile IDs, related order/customer, supplier item ID and status. Encrypted activation payloads and activation codes are never returned by the admin list API.
- Catalog: live read-only FoxReload catalog fetch, validation/exclusion counts, duplicate count and current retail-price preview.
- Webhooks: FoxReload event history and sanitized Pally postback verification history.
- Integrations: configured/not-configured indicators plus manual read-only checks for PostgreSQL (`SELECT 1`), FoxReload categories API, and Pally status for an existing bill. Secrets, API tokens and encryption keys are never returned.

All admin responses use `Cache-Control: no-store, private`.

## Safety boundary

The first version is intentionally read-only. It does not expose buttons to:
- create or refund Pally bills;
- create/pay FoxReload supplier orders;
- run the fulfillment worker;
- replay or mutate provider callbacks;
- edit customer eSIM activation data.

The configuration indicators alone do not prove a remote service is reachable or a provider dashboard webhook is registered. Explicit admin diagnostics perform only read-only requests: a PostgreSQL ping, FoxReload category read, or Pally status lookup for an existing bill. No test bill or supplier order is created.

The catalog panel performs read-only FoxReload GET requests. It does not create supplier orders or debit the FoxReload balance.

## Pally event history

The Pally Result URL handler stores a sanitized event record after signature/status evaluation. The stored JSON is limited to order ID, amount, callback status, transaction ID, currency and payment method; the signature itself is not stored. Duplicate deliveries with the same signed callback fingerprint are de-duplicated by the event primary key.

The migrations `20261209170000_pally_webhook_events` and `20261209180000_order_supplier_cost_snapshot` must be applied through the normal reviewed deployment migration process before event history and cost snapshots are available in production.

## Cost and margin visibility

New orders capture the FoxReload RUB catalogue price and the configured retail markup at checkout time. The overview reports paid revenue and an estimated gross margin from these snapshots. It is not net profit and does not include Pally fees, refunds, supplier price changes between checkout and supplier order creation, FX costs, or other expenses. Older orders without a cost snapshot are counted separately. The actual supplier charge still needs reconciliation against the supplier order/payment response before a final profit report can be trusted.

## Next admin milestones

1. Reconciliation queue: ambiguous Pally bill creation, payment callback mismatches and supplier order/payment outcomes.
2. Safe manual review tools with mandatory confirmation and immutable audit records; no automatic retry for ambiguous financial outcomes.
3. Pricing management: per-category/per-product markup overrides, price history and preview before publication. Keep the approved tiered pricing strategy separate from current live defaults until supplier RUB conversion and fees are verified.
4. Supplier diagnostics: explicit, read-only API connectivity checks and catalog sync timestamps.
5. Content/SEO management and customer support tools.
6. Role management and optional second-factor authentication before granting more than one administrator.

## Test strategy

CI uses synthetic users/events and mocked HTTP responses. Never use live Pally bill creation, FoxReload order creation, FoxReload `/pay`, or production callbacks as a test. Live integration verification requires separate explicit approval and a documented test account/mode from each provider.
