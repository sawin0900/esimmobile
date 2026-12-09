# FoxReload order fulfillment state machine

This module is a dependency-injected coordinator called by the protected internal worker endpoint. A confirmed Pally callback queues eligible orders; the worker performs supplier fulfillment. Tests use mock dependencies only.

## Preconditions

- Local order exists.
- Local order status is `paid`.
- Related payment status is `PAID`.
- The stored payment amount exactly equals the server-calculated order total (100%, in the same currency). Missing totals, missing payment amounts, underpayments and overpayments are routed to manual payment review before any FoxReload request.
- The same exact 100% comparison is repeated when processing the supplier completion event and again inside the database transaction that persists activation data and marks the order delivered. If the payment state or amount no longer qualifies, no new activation data is persisted.
- Provider callbacks independently verify the full expected amount and currency before marking a payment paid. ENOT's `credited` field is the net amount after provider fees; it does not replace the gross invoice amount used for the 100% comparison.
- Product ID and quantity are stored on the local order.

A browser redirect, callback body alone, or a FoxReload webhook is not proof of customer payment.

## Safe sequence

1. Atomically claim `NOT_STARTED -> CREATING`.
2. Search FoxReload by the stable local order ID as `idempotencyKey`.
3. Create a supplier order only if the lookup confirms none exists.
4. Persist the supplier order ID before any balance-impacting request.
5. Atomically claim `ORDER_CREATED -> PAYING`.
6. Call the supplier's balance payment endpoint once.
7. Mark `SUPPLIER_PAID` only after a successful response.

## Ambiguous outcomes

- `CREATING`, `CREATE_UNKNOWN`, or `CREATE_REVIEW`: stop and reconcile by idempotency key. Never blindly create again.
- `PAYING`, `PAYMENT_UNKNOWN`, or `PAYMENT_REVIEW`: stop and check supplier order/payment status manually. Never blindly call the balance payment endpoint again.
- If the supplier order ID cannot be saved, payment is not attempted.
- Atomic compare-and-set operations are required for both claims; a process-local lock is not sufficient across multiple API instances.

## Current operational state

The PostgreSQL-backed fulfillment store, Pally callback queueing, protected worker endpoint and eSIM completion processor are implemented in `main`. A verified Pally SUCCESS callback marks the local payment/order paid and queues fulfillment in one database transaction. The protected worker can create/pay the FoxReload order and process persisted `order.completed` events. However, the worker is intentionally not scheduled or invoked in production. No live supplier purchase or balance debit has been performed as part of this source audit. Ambiguous create/payment states are parked for manual reconciliation; the system must not blindly retry a balance-impacting request. All automated tests use mocks, not live supplier transactions.

## Activation data

Do not copy LPA activation codes, QR payloads, or ICCIDs into general webhook logs. Before customer delivery, store activation secrets encrypted at rest, restrict reads to the owning account, and ensure logs/errors never include those values.


## Encrypted eSIM delivery

The current FoxReload OpenAPI defines:
- `items[].externalData` as delivered data; for `deliveryType: "esim"` it contains the LPA activation code(s).
- `items[].externalId` as the external product ID; for eSIM it carries the profile ICCID.
- `order.completed` webhook `data` as the full order response, including delivered codes.

The API code now includes an AES-256-GCM helper, strict completed-eSIM-line validation, a completion processor, a PostgreSQL persistence adapter, and an authenticated `GET /api/account/esims` endpoint. New activation payloads are stored encrypted; the legacy plaintext ICCID column is retained for migration safety but is not used for new records.

Set `ESIM_ENCRYPTION_KEY` to a randomly generated 32-byte hexadecimal value and keep it outside source control. Losing this key makes stored activation data unrecoverable; rotation requires an explicit re-encryption migration.

The completion processor is invoked by the protected worker after webhook events have been persisted. The account UI can display records after successful processing. The worker is not scheduled in production.


## Automatic worker

A successful, independently verified Pally callback now changes the local order to `paid` and places it in `fulfillmentStatus=QUEUED` in the same database transaction.

A protected worker endpoint is available at:

`POST /api/internal/fulfillment/run`

It requires `Authorization: Bearer <FULFILLMENT_WORKER_TOKEN>`. Configure a long random token and a 32-byte hexadecimal `ESIM_ENCRYPTION_KEY`; the worker refuses to start if encryption is not configured. Do not schedule or invoke this endpoint yet. Only after separate owner approval, deployment of the reviewed `main` commit, database migration/backup checks, encryption-key and worker-token configuration, and an agreed controlled test may it be scheduled from a trusted server-side scheduler. Never call it from the public browser.

Each worker run:
1. Claims up to 10 confirmed-paid queued orders using database compare-and-set.
2. Looks up the supplier order by the stable local idempotency key before creating.
3. Persists the supplier order ID before charging the FoxReload balance.
4. Never automatically repeats an ambiguous supplier balance payment.
5. Processes up to 20 persisted `order.completed` events, re-fetching the supplier order and checking local payment, supplier order ID, idempotency key and `SUPPLIER_PAID` state.
6. Encrypts activation codes and ICCID, saves them transactionally, and marks the local order delivered.

Webhook events have an atomic processing lease. Stale leases can be reclaimed after five minutes. Duplicate event deliveries cannot overwrite an existing eSIM profile or reassign it to another customer.

The worker is implemented but has not been configured or invoked against production. Before enabling it, configure the encryption key and worker token, apply the new Prisma migrations, and test with supplier sandbox/test products if available. A real paid customer order will debit the FoxReload balance, so production execution still requires explicit approval.


## Refund and delivery serialization

Pally and ENOT refund handlers acquire the same PostgreSQL `Payment` row lock used by final eSIM delivery. This serializes refund state changes with activation-data persistence. A refund that wins the lock prevents delivery; if delivery has already committed, the refund path records a manual-review state rather than treating supplier-side revocation as automatic.

ENOT full refunds are classified as `REFUNDED` only when the refund amount exactly equals the original gross payment. Partial, missing, malformed, or over-refund amounts fail closed to `REFUND_REVIEW`. Any ENOT refund after `DELIVERED` also becomes `REFUND_REVIEW` and moves the order to `payment_review`. eSIM account retrieval requires payment status `PAID`, so refund-review and refunded payments do not expose activation data.

These are application-level controls covered by automated tests; they do not prove provider webhook configuration or live supplier revocation behavior.