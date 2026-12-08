# Pally payment integration

The Pally API client and a server-side checkout endpoint are implemented. Checkout is disabled by default and cannot create bills unless `PALLY_CHECKOUT_ENABLED=true`, `PALLY_API_TOKEN`, and `PALLY_SHOP_ID` are configured.

## Required account setup

1. The Pally shop must be moderated/approved.
2. Add the production server's public IP to Pally's API allowlist.
3. Store the API token and shop ID only in the deployment environment / GitHub Secrets. Never put them in the browser, repository, or chat.
4. Configure the Pally Result URL only after the signed postback receiver is deployed and tested.

## API client

- Base URL: `https://pal24.pro/api/v1`
- Authentication: `Authorization: Bearer <PALLY_API_TOKEN>`
- Bill creation: `POST /bill/create` with `application/x-www-form-urlencoded` body
- Payment status: `GET /bill/status?id=<bill_id>`
- Bill type: `normal`
- Supported storefront methods in the client: `BANK_CARD` and `SBP`

The bill request carries the local order ID, amount, shop ID, currency, payment method and success/fail/result URLs. The client enforces HTTPS return URLs.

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

This PR adds the server-side Pally API client, signed postback receiver, remote status confirmation and unit tests. Checkout creation is implemented behind `PALLY_CHECKOUT_ENABLED=true` and remains disabled by default (`false` in `.env.example`). When enabled, `POST /api/checkout` requires an authenticated `esim_session`, a valid `Idempotency-Key`, a live eSIM product fetched server-side, and a supported payment method. The amount is taken from the server's RUB catalog response, never from the browser. The current storefront displays the FoxReload catalog price directly; do not enable checkout until the approved retail markup/pricing rules are implemented and reconciled with displayed prices. An uncertain Pally bill-creation result is marked `BILL_CREATE_UNKNOWN` and is not retried automatically, preventing duplicate invoices. No live callback URL should be registered until deployment and configuration, and no FoxReload purchase or eSIM delivery is initiated by checkout or the Pally receiver. The Pally shop must be moderated and production credentials configured before live use.
