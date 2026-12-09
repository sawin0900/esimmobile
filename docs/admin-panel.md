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
- Catalog: live FoxReload catalog fetch, supplier/current retail prices, validation/exclusion counts and duplicate count. Admins can save per-product markup/retail-price drafts; drafts are not published to checkout or the public catalog.
- Webhooks: FoxReload event history and sanitized Pally postback verification history.
- Finance: paid RUB payment totals, supplier-cost snapshots and daily gross-margin estimates for a maximum 90-day range. Pally fees, refunds and other costs are not yet included.
- Audit log: append-only admin action history for catalog pricing draft creation/updates.
- Integrations: configured/not-configured indicators plus manual read-only checks for PostgreSQL (`SELECT 1`), FoxReload categories API, and Pally status for an existing bill. Secrets, API tokens and encryption keys are never returned.

All admin responses use `Cache-Control: no-store, private`.

## Safety boundary

The panel allows administrators to save catalog pricing drafts and records each change in the audit log. Drafts do not change public prices, checkout totals, or supplier orders. Other operational and financial actions remain disabled. It does not expose buttons to:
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
3. Pricing management: review draft markups, then add a separate reviewed publication workflow with price history and rollback. Keep the approved tiered pricing strategy separate from current live defaults until supplier RUB conversion and fees are verified.
4. Supplier diagnostics: explicit, read-only API connectivity checks and catalog sync timestamps.
5. Content/SEO management and customer support tools.
6. Reconcile Pally fees, refunds and supplier charges before presenting net profit.
6. Role management and optional second-factor authentication before granting more than one administrator.

## Test strategy

CI uses synthetic users/events and mocked HTTP responses. Never use live Pally bill creation, FoxReload order creation, FoxReload `/pay`, or production callbacks as a test. Live integration verification requires separate explicit approval and a documented test account/mode from each provider.


## Customer support inbox

The public contacts page accepts support requests with a reply email, subject, optional order reference and message. Requests are rate-limited per client IP and stored as support tickets. The admin inbox supports NEW, IN_PROGRESS and RESOLVED states plus internal-only notes. The admin can open a mail client to reply; email delivery is not automatic. Do not ask customers to submit passwords, payment-card details or eSIM activation secrets.

## Promo code drafts

Admins can create unique uppercase promo-code drafts with percentage or fixed-RUB discounts, optional usage limits and validity dates. Drafts can be paused or returned to draft. They are deliberately not accepted by checkout and do not alter order totals; redemption, usage counting and activation require a separate reviewed checkout implementation.


## Reconciliation queue

The read-only reconciliation queue combines uncertain Pally bill creation/payment states, rejected or failed Pally callbacks, failed/review/stale FoxReload webhook events, and fulfillment records in review/error states. It shows only operational identifiers and sanitized reason text; provider payloads, signatures, payment URLs and eSIM activation secrets are not exposed.

The queue is an investigation aid, not a repair tool. It does not retry payments, create or pay supplier orders, replay callbacks, or trigger fulfillment. Cases must be checked against the provider and internal order history before any separately reviewed manual action.

## Customer account management

The admin user directory links to a customer detail page with profile metadata, the latest 100 orders, payment states and eSIM profile metadata. Activation secrets, password hashes, sessions and password-reset tokens are never returned. There is no separate subscription model in the current database, so subscription history is explicitly unavailable rather than inferred.

Administrators can block or unblock customer accounts. Blocking requires a reason of at least three characters, revokes all existing sessions and prevents subsequent password login. Admin accounts cannot be blocked through this endpoint. Every status change is written to the admin audit log. The migration `20261209130000_admin_user_management` adds the nullable block timestamp and reason; apply it only through the reviewed production migration process.


## Manual reconciliation reviews

The reconciliation queue supports recording a manual review for a Pally payment, Pally callback, FoxReload webhook, or fulfillment case. The administrator must select a decision, enter a note (5–2,000 characters), and type the exact confirmation phrase `CONFIRM REVIEW`. The API re-reads the source record and captures its current status; clients cannot supply or override that status.

Each submission creates a new `ReconciliationReview` row and a corresponding `AdminAuditLog` entry in one database transaction. Reviews are append-only in the application: there is no update/delete endpoint. History is scoped to the source kind and source ID and displays the actor, timestamp, captured source status, decision, and note.

This workflow is documentation only; it does not mark the source item resolved, change payment/order/webhook/fulfillment state, contact Pally or FoxReload, create/refund/pay bills, retry supplier orders, replay callbacks, or trigger eSIM delivery. A decision is an administrative note, not proof of provider settlement or successful delivery. The migration `20261209230000_reconciliation_manual_reviews` must be applied through the normal reviewed production migration process before using this feature in production.
