# FoxReload order fulfillment state machine

This module is a dependency-injected coordinator. It does not call FoxReload by itself and is not wired to the Pally webhook yet. Tests use mock dependencies only.

## Preconditions

- Local order exists.
- Local order status is `paid`.
- Related Pally payment status is `PAID`.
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

## Not yet enabled

The coordinator is not connected to production persistence or the Pally callback. No feature flag is enabled, no supplier order is created, and no supplier balance is debited by this code path. A PostgreSQL-backed store and migration now persist the fulfillment state and implement atomic compare-and-set claims for creation and supplier payment. The coordinator is still not wired into the Pally callback or a background worker. A restart during CREATING or PAYING is deliberately parked for reconciliation; automatic supplier payment retries are not allowed. Before production wiring, add a reconciliation worker based on FoxReload's documented order/payment status fields and test its behavior against the provider's exact response schema.

## Activation data

Do not copy LPA activation codes, QR payloads, or ICCIDs into general webhook logs. Before customer delivery, store activation secrets encrypted at rest, restrict reads to the owning account, and ensure logs/errors never include those values.


## Encrypted eSIM delivery

The current FoxReload OpenAPI defines:
- `items[].externalData` as delivered data; for `deliveryType: "esim"` it contains the LPA activation code(s).
- `items[].externalId` as the external product ID; for eSIM it carries the profile ICCID.
- `order.completed` webhook `data` as the full order response, including delivered codes.

The API code now includes an AES-256-GCM helper, strict completed-eSIM-line validation, a completion processor, a PostgreSQL persistence adapter, and an authenticated `GET /api/account/esims` endpoint. New activation payloads are stored encrypted; the legacy plaintext ICCID column is retained for migration safety but is not used for new records.

Set `ESIM_ENCRYPTION_KEY` to a randomly generated 32-byte hexadecimal value and keep it outside source control. Losing this key makes stored activation data unrecoverable; rotation requires an explicit re-encryption migration.

The completion processor is not yet attached to a background worker or invoked by the webhook receiver. The account UI is ready to display records after that processing path is wired and tested.
