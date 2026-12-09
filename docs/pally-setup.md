# Pally payment integration

The Pally API client, server-side checkout endpoint, payment postback receiver, and refund postback receiver are implemented. Checkout is disabled by default and cannot create bills unless `PALLY_CHECKOUT_ENABLED=true`, `PALLY_API_TOKEN`, and `PALLY_SHOP_ID` are configured.

## Required account setup

1. The Pally shop must be moderated/approved.
2. Add the production server's public IP to Pally's API allowlist.
3. Store the API token and shop ID only in the deployment environment / GitHub Secrets. Never put them in the browser, repository, or chat.
4. Configure the Pally Result URL and separate Refund URL only after the respective receivers are deployed and tested.
5. Refund status lookup/API access may require activation by Pally support. Confirm access with Pally before relying on live refund callbacks.

## API client

- Base URL: `https://pal24.pro/api/v1`
- Authentication: `Authorization: Bearer <PALLY_API_TOKEN>`
- Bill creation: `POST /bill/create` with `application/x-www-form-urlencoded` body
- Payment status: `GET /bill/status?id=<bill_id>`
- Bill type: `normal`
- Supported storefront methods in the client: `BANK_CARD` and `SBP`

The bill request carries the local order ID, amount, shop ID, currency, payment method and success/fail/result URLs. The client enforces HTTPS return URLs.

## Refund postbacks

- Configure the separate Pally Refund URL as `https://esimmobile.ru/api/webhooks/pally/refund` only after this receiver is deployed and tested.
- The refund callback is form-urlencoded and includes `Id`, `Amount`, `Currency`, `Status`, `InvId`, `BillId`, `PaymentId`, and `SignatureValue`.
- Verify `UPPERCASE(MD5(Amount + ":" + Currency + ":" + BillId + ":" + PaymentId + ":" + Id + ":" + API_TOKEN))` using constant-time comparison.
- `order_id` is optional in Pally refund creation. If `InvId` is absent from the callback, correlate the payment by the stored unique `BillId`; if `InvId` is present, require it to match the local order.
- A signed `SUCCESS` callback is not sufficient: fetch `GET /refund/status?id=<refund_id>` and require `success=true`, `status=SUCCESS`, matching refund ID, payment entity ID, amount and currency.
- A confirmed full refund moves a paid payment to `REFUNDED` and its order to `refunded`. A partial refund moves it to `REFUND_REVIEW` and the order to `payment_review`.
- A repeat callback for the same verified refund ID is idempotent. A different refund ID received after the payment is already `REFUNDED` is not silently discarded; it is recorded as `REFUND_REVIEW` for manual provider reconciliation.
- Failed refunds are acknowledged without changing payment state. Non-final or unverifiable callbacks are rejected for provider retry/review.
- The order status change prevents a queued but not-yet-started order from being picked up by the fulfillment worker. This integration does not revoke eSIM profiles already delivered; those cases require manual support/provider review.
- Full and partial refund creation endpoints are account-gated by Pally support. The application does not issue refunds automatically; API methods are documented for future, explicitly authorized admin workflows only.

## Fulfilment security rules

- Browser redirects to Success URL or Fail URL are not proof of payment.
- The Result URL callback is form-urlencoded and must be signature-verified using the Pally formula `UPPERCASE(MD5(OutSum + ":" + InvId + ":" + API_TOKEN))`.
- The receiver is `POST /api/webhooks/pally` and accepts `application/x-www-form-urlencoded` fields.
- After signature verification, the server fetches `GET /bill/status?id=<stored bill_id>` from Pally and verifies `SUCCESS`, the exact local order ID, amount and currency.
- Only after all checks pass does the receiver atomically mark the local Payment `PAID` and its Order `paid`.
- `NEW`, `PROCESS`, `UNDERPAID`, `OVERPAID` and `FAIL` do not mark an order paid and never trigger supplier purchase or eSIM delivery.
- Retries are idempotent: the Pally transaction ID is stored in a unique column; the same transaction is acknowledged without a second state change, while a different transaction is rejected.
- Do not trust an amount, order ID, or status supplied only by the browser.

## Current state

The `main` branch contains the server-side Pally API client, signed payment and refund postback receivers, remote status confirmation, refund review handling, and automated tests. Checkout creation is implemented behind `PALLY_CHECKOUT_ENABLED=true` and remains disabled by default (`false` in `.env.example`). When enabled, `POST /api/checkout` requires an authenticated `esim_session`, a valid `Idempotency-Key`, a live eSIM product fetched server-side, and a supported payment method. The amount is taken from the server's RUB catalog response, never from the browser. Retail prices are calculated centrally by the API from FoxReload's RUB supplier price. `ESIM_DEFAULT_MARKUP_PERCENT` defaults to a provisional 15%; `ESIM_MAX_MARKUP_PERCENT` defaults to 30% and is a hard ceiling on markup over supplier cost. The API applies the same whole-ruble upward-rounded price to catalogue, search, product detail, and Pally checkout. The 15% default is a starting configuration, not a verified comparison against competitor prices. The separate business rule not to exceed market prices by more than 20–30% requires current competitor price checks before production launch; the code cannot infer market prices from FoxReload's wholesale feed. An uncertain Pally bill-creation result is marked `BILL_CREATE_UNKNOWN` and is not retried automatically, preventing duplicate invoices. No live callback URL should be registered until deployment and configuration, and no FoxReload purchase or eSIM delivery is initiated by checkout or the Pally receiver. The Pally shop must be moderated and production credentials configured before live use.

The product detail page includes a gated payment panel with bank-card and SBP selection. It redirects only to a validated HTTPS Pally payment URL and retains the idempotency key if the customer retries after a request error. The browser-facing switch is `NEXT_PUBLIC_CHECKOUT_ENABLED`; keep it `false` together with `PALLY_CHECKOUT_ENABLED=false` until the complete payment and fulfilment flow has been reviewed. Enabling only the public UI switch does not enable server-side checkout.

No production Pally credentials, Result URL, Refund URL, refund API activation, live payment, or refund have been configured or verified by this source-code work.