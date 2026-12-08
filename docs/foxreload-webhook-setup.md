# FoxReload webhook setup

This receiver is prepared in the API but is not active in production until this pull request is reviewed, merged, deployed, and the database migration is applied.

## Configure the signing secret

1. Generate a strong random secret locally, for example with `openssl rand -hex 32`.
2. Configure the matching signing secret in the FoxReload dashboard when creating the webhook.
3. Add the same value to the GitHub Actions / deployment environment as `FOXRELOAD_WEBHOOK_SECRET`.
4. Never commit the secret or paste it into source code or chat.

## FoxReload dashboard

- Name: `eSIM Mobile`
- URL: `https://esimmobile.ru/api/webhooks/foxreload`
- Event: `order.completed` only
- Do not subscribe to `banking_card.three_ds_code`.

Only create the dashboard webhook after the receiver is deployed and reachable over HTTPS.

## Receiver behavior

- Verifies `X-Webhook-Signature` as HMAC-SHA256 over `timestamp + "." + exact raw request body`.
- Rejects timestamps more than five minutes from server time.
- Uses constant-time signature comparison.
- Persists each event in `FoxReloadWebhookEvent`, whose primary key is the provider event ID; duplicate deliveries are acknowledged without duplicate inserts.
- Stores only the supplier order ID, local `idempotencyKey`, event metadata and status. It deliberately strips `items[].externalData` (LPA activation codes), ICCIDs and fulfillment notes from the event JSON. A later fulfillment worker must fetch the order by supplier ID and store customer activation data through a separate protected/encrypted path.
- Returns 202 only after durable persistence, so FoxReload can retry on storage failures.
- Does not create supplier orders, trigger payments, or deliver an eSIM. Fulfilment must be implemented separately after matching the supplier order to a verified paid customer order.

## Database

Apply the checked-in Prisma migration with the normal deployment migration process (`prisma migrate deploy`) before enabling the webhook.
