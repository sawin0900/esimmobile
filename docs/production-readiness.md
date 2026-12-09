# Production readiness checklist

This repository is intentionally kept in draft mode. Completing this checklist is
not permission to deploy, enable checkout, register provider callbacks, create
supplier orders, or run fulfillment.

## Website and legal information

- [ ] Complete `docs/legal-sales-model.md`; obtain written FoxReload confirmation and a written review of the selected NPD/legal model before publishing sales terms or enabling checkout.
- [ ] Keep sales blocked if the supplier contract, seller/merchant role, tax/receipt flow, refund responsibility, or personal-data transfer basis is unresolved.

- [ ] Confirm the seller's legal identity and the applicable registration details.
- [ ] Review the terms, privacy notice, consent wording, and account-deletion process
  with a qualified Russian legal specialist.
- [ ] Confirm actual personal-data storage locations, database backups, processors,
  cross-border transfers, retention periods, and deletion procedures before stating
  them in public documents.
- [ ] Verify that support@esimmobile.ru is controlled by the operator and monitored.
- [ ] Review the website on desktop and mobile after the final production build.
- [ ] Keep the draft banner and no-index settings until the public launch is approved.

## Authentication and email

- [ ] Configure SMTP only in the server environment: SMTP_HOST, SMTP_PORT,
  SMTP_USER, SMTP_PASS, SMTP_FROM, and APP_URL.
- [ ] Verify sender-domain authentication and delivery with a controlled mailbox.
- [ ] Test password reset end to end, including expiration, one-time use, and
  invalidation of existing sessions.
- [ ] Never put SMTP credentials, reset tokens, or other secrets in Git.

## FoxReload and eSIM data

- [ ] Confirm the production FoxReload API key and account permissions.
- [ ] Configure FOXRELOAD_WEBHOOK_SECRET in the server environment and verify the
  provider's exact webhook signature contract and callback URL before registration.
- [ ] Confirm the actual supplier order statuses and response shape for create,
  lookup, and payment operations.
- [ ] Generate and securely store a unique 32-byte hexadecimal
  ESIM_ENCRYPTION_KEY; do not commit it or reuse it across environments.
- [ ] Confirm that activation data remains encrypted at rest and is returned only
  to the authenticated owner of the corresponding order.
- [ ] Review FoxReload balance, order reconciliation, and manual-review procedures.

## Pally payments

- [ ] Complete merchant onboarding/moderation and confirm the production API
  credentials and shop identifier with Pally.
- [ ] Confirm the current API contract, supported payment methods, callback fields,
  remote status response, and callback URL with Pally.
- [ ] Verify HTTPS and callback delivery using an approved test environment.
- [ ] Review idempotency, duplicate callbacks, amount/currency matching, and
  payment reconciliation before accepting real payments.
- [ ] Confirm the retail price calculation against the supplier's actual RUB price,
  currency conversion (if any), product equivalence, and payment fees.
- [ ] Keep PALLY_CHECKOUT_ENABLED=false and NEXT_PUBLIC_CHECKOUT_ENABLED=false
  until every payment gate above is complete and separately approved.

## Database and fulfillment

- [ ] Take and verify a restorable production database backup.
- [ ] Follow docs/database-migration-rollout.md. Never apply the baseline migration
  to an existing populated database as if it were a new database.
- [ ] Rehearse the exact migration procedure on a restored copy and verify schema
  parity and existing application data.
- [ ] Configure a long random FULFILLMENT_WORKER_TOKEN in the server environment.
- [ ] Design, test, and monitor a safe worker schedule with locking, retries, alerts,
  and manual reconciliation. The internal fulfillment endpoint can cause a
  balance-impacting FoxReload operation.
- [ ] Do not invoke the fulfillment endpoint as a health check or deployment test.
- [ ] Do not create real supplier orders, debit the FoxReload balance, or deliver
  eSIMs until the operator explicitly authorizes that live workflow.

## Environment and deployment

- [ ] Set all production environment values from a secure secret store or server
  environment; never copy real secrets into .env.example or GitHub.
- [ ] Confirm API and web service bind addresses, reverse-proxy rules, TLS,
  firewall policy, health checks, logs, backups, and restart behavior.
- [ ] Verify the final GitHub Actions run is green for the exact commit selected
  for release.
- [ ] Deploy only after separate operational approval; preserve the previous
  release and a tested rollback path.

## Current repository safeguards

- Checkout flags are false in .env.example.
- SMTP credentials, Pally credentials, webhook secrets, worker token, and the
  eSIM encryption key are placeholders or blank in .env.example.
- GitHub Actions validates migrations against a fresh disposable PostgreSQL
  database; this does not prove that the production database is safe to migrate.
- No production worker schedule is defined by this repository.
