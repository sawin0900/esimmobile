# Pally integration — webhook foundation

This change adds the first server-side webhook layer only. It does **not** create bills, accept customer checkout, issue refunds, call payout APIs, or place FoxReload orders.

## Configuration

Set `PALLY_API_KEY` in the API runtime environment. This is the Pally API token and webhook-signature secret. Keep it in the server's secret manager or environment file; never commit a real token or expose it to the browser.

The API base URL is `PALLY_BASE_URL=https://pal24.pro/api/v1` for later outbound API work.

## Callback URLs

After this code has been deployed and the database migration has been applied, the proposed callback URLs are:

- Payment Result URL: `https://esimmobile.ru/api/webhooks/pally/payment`
- Refund URL: `https://esimmobile.ru/api/webhooks/pally/refund`
- Chargeback URL: `https://esimmobile.ru/api/webhooks/pally/chargeback`

Do not configure these URLs in the Pally dashboard before deployment, migration, and end-to-end testing.

## Signature verification

All callbacks must be sent as `application/x-www-form-urlencoded`.

- Payment: `UPPERCASE(MD5(OutSum + ":" + InvId + ":" + PALLY_API_KEY))`
- Refund: `UPPERCASE(MD5(Amount + ":" + Currency + ":" + BillId + ":" + PaymentId + ":" + Id + ":" + PALLY_API_KEY))`
- Chargeback: `UPPERCASE(MD5(BillId + ":" + PaymentId + ":" + Id + ":" + PALLY_API_KEY))`

Comparison is constant-time. Duplicate form keys are rejected. The callback payload is validated before it is stored.

## Persistence and retry behavior

Verified notifications are written to `PallyWebhookEvent`. The unique `eventKey` makes retries idempotent. A repeated event receives HTTP 200 without creating a second row. If persistence fails, the API returns HTTP 503 so Pally can retry.

Apply the Prisma migration during a controlled database maintenance/deployment step:

```sh
pnpm --filter api exec prisma migrate deploy --schema ../../prisma/schema.prisma
```

Run it from the repository root with `DATABASE_URL` set to the target database. Generate the Prisma client as part of the API build.

## Deliberate safety boundary

At this stage, a verified callback is only recorded. A payment with `Status=SUCCESS` does not automatically mark an order paid and does not trigger FoxReload fulfillment. Refund and chargeback callbacks likewise do not alter orders or user balances yet. Those transitions require checkout/order records, expected amount and currency snapshots, a transactionally safe state machine, and separate fulfillment retry handling.

Payout and P2P callbacks are not registered because those features are not required for the initial eSIM purchase flow.

## Before enabling live callbacks

1. Confirm Pally merchant approval, shop ID, API permissions, callback IPs, and signature contract with Pally support.
2. Apply the migration and deploy the exact tested commit.
3. Test valid, invalid, duplicate, delayed, and out-of-order notifications in a Pally test environment.
4. Verify reverse-proxy body handling and that the API receives the original form fields.
5. Only then configure the callback URLs in the Pally dashboard.
