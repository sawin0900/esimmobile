# Issue #52 fulfillment safety audit

This is a source and mock-test review only. No provider credentials, production
endpoints, supplier workers, real payments, refunds, or database migrations were
used.

## Lifecycle findings

- Pally and ENOT checkout calculate the RUB amount on the server and persist
  that amount as both the local order total and payment amount. Idempotency
  keys prevent an uncertain invoice-creation result from being retried as a
  second invoice.
- Pally callbacks require a valid signature and an authoritative Pally bill
  status matching the local order, payment amount, and currency. ENOT callbacks
  authenticate the complete payload and require the matching invoice, order,
  exact amount, currency, and supported event type/code before changing state.
- Supplier fulfillment requires a locally `PAID` payment and exact positive
  equality between the full order total and gross payment amount. Missing,
  malformed, underpaid, or overpaid values are routed to payment review before
  a FoxReload request.
- Atomic state claims and the stable local order ID prevent duplicate creation
  and payment attempts. Ambiguous supplier create/payment outcomes are parked
  for reconciliation rather than retried automatically.
- Completion re-fetches the supplier order and checks its local idempotency
  key, order ID, product, quantity, and completed status. The persistence
  transaction locks the payment row and rechecks paid state and exact total
  before saving eSIM data. Refund processing locks that same row, serializing
  refunds against final delivery.
- FoxReload webhook persistence strips activation codes, ICCIDs, and notes.
  eSIM activation data is encrypted with AES-256-GCM; account retrieval is
  owner-scoped and rechecks delivered and fully-paid state. The API logger
  redacts credential and signature headers.

No confirmed delivery-bypass defect was found, so no production code change
was warranted.

## Remaining blockers

- Production provider credentials, webhook registrations, `ESIM_ENCRYPTION_KEY`,
  worker token, database state, and deployment settings cannot be verified
  from this repository.
- Live Pally/FoxReload contract behavior and supplier sandbox behavior remain
  unverified. The fulfillment worker and all live payment/refund/supplier
  operations must remain disabled until separately authorized and configured.
- The complete API suite requires PostgreSQL. It could not run here because no
  `DATABASE_URL` or available Docker daemon was present; isolated API lifecycle
  tests use mocks.
