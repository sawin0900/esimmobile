# Pally payment integration preparation

This document records the provider settings supplied for eSIM Mobile. It does not enable checkout or process real payments.

## Provider endpoints

- Customer-facing website and payment pages: https://pally.info/
- API base URL (updated per Pally's notice dated 2026-12-08): https://pal24.pro/api/v1
- Environment variable: `PALLY_BASE_URL`

FoxReload remains the eSIM supplier and is configured separately through `FOXRELOAD_BASE_URL`. Pally is the customer payment provider.

## Callback source IPs supplied by Pally

- `138.201.53.39`
- `213.136.76.226`
- `213.136.84.70`

These addresses are candidates for an inbound firewall allowlist once the callback endpoint is implemented and the server/network configuration is reviewed. IP filtering must not be treated as proof that a payment succeeded.

## Proposed callback URLs

These are proposed paths only; do not enter them in the Pally merchant cabinet until matching routes have been implemented and deployed:

- Success redirect: `https://esimmobile.ru/payment/success`
- Failure redirect: `https://esimmobile.ru/payment/fail`
- Result callback: `https://esimmobile.ru/api/payments/pally/result`
- Refund callback: `https://esimmobile.ru/api/payments/pally/refund`
- Chargeback callback: `https://esimmobile.ru/api/payments/pally/chargeback`

## Go-live blockers

1. Obtain written confirmation from Pally that tourist travel eSIM resale is permitted for this merchant/project URL.
2. Confirm whether eSIM orders require the `order-item-resource` payload and identify the exact required fields.
3. Confirm the current API authentication, bill creation, callback authentication/signature, payment status, refund, and chargeback contracts from Pally's current documentation.
4. Implement idempotent callback processing and verify payment status with Pally before marking an order paid.
5. Keep checkout, real payment creation, and FoxReload fulfillment disabled until the integration is tested and the merchant/project is approved.

Never commit real API keys. Store credentials only in the deployment environment's secret configuration.
