# Pally payment integration

The Pally client is prepared but is not connected to checkout and cannot create bills unless the server has both `PALLY_API_TOKEN` and `PALLY_SHOP_ID`.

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

This PR adds the server-side Pally API client, signed postback receiver, remote status confirmation and unit tests. Checkout creation remains disabled: no public endpoint creates bills, no live callback URL should be registered until deployment and configuration, and no FoxReload purchase or eSIM delivery is initiated by the Pally receiver. The Pally shop must be moderated and production credentials configured before live use.
