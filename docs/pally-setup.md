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
- After signature verification, the server must fetch the bill/payment status from Pally and verify the returned order ID, amount and currency against the local order.
- Only a confirmed `SUCCESS` for the exact local order and amount may trigger the FoxReload order workflow.
- `NEW`, `PROCESS`, `UNDERPAID`, `OVERPAID` and `FAIL` must not trigger supplier purchase or eSIM delivery.
- Postback retries must be idempotent. Persist a unique payment/transaction identifier before acknowledging the callback.
- Do not trust an amount, order ID, or status supplied only by the browser.

## Current state

This PR adds a server-side Pally API client and unit tests for bill creation, payment-status lookup, and the postback signature. It does not expose a checkout endpoint, accept live callbacks, create bills, or initiate FoxReload purchases. The Pally shop is not yet moderated, and no credentials are assumed to be configured.
