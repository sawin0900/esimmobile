# Production readiness checklist

This repository is intentionally kept in draft mode. Completing this checklist is
not permission to deploy, enable checkout, register provider callbacks, create
supplier orders, or run fulfillment.

## Scope and evidence

This is a pre-release checklist, not evidence that production is ready. Repository
checks can confirm source configuration and CI results only; they cannot confirm
the current VPS, production database, DNS, external provider dashboards, backups,
or legal approvals. Record the exact reviewed commit and the evidence owner/date
outside this repository. Do not add hostnames, personal data, credentials, backup
contents, or provider prices to GitHub.

The current source has these boundaries:

- The API binds to `127.0.0.1:3001`. Next.js proxies `/api/*` to that API; the
  external reverse proxy configuration is not in this repository. Keep port
  `3001` private and route public HTTPS traffic only to the approved web service.
- `GET /api/health` is a process liveness response, not a database, SMTP, provider,
  or fulfillment check. `GET /health` exists on Fastify but is not part of the
  Next.js `/api/*` rewrite. Do not treat either response as proof of full readiness.
- `POST /api/internal/fulfillment/run` can create/pay supplier orders. It is not a
  health check and must not be called or scheduled as part of this checklist.
- `.env.example` contains placeholders and checkout-disabled defaults; it is not
  a production environment file. CI uses a fresh disposable PostgreSQL 16 service
  and does not establish production schema parity or backup restorability.

## Safe, read-only preflight commands

Run only from an approved operator session. These commands do not deploy, restart
services, change DNS/firewall rules, modify a database schema, submit a payment,
or invoke fulfillment. Do not paste raw environment files, full connection URLs,
or unredacted logs into an issue or pull request.

### Confirm the release candidate and CI

From the checked-out release candidate:

```bash
git status --short
git rev-parse HEAD
git log -1 --format='%H %s'
```

In GitHub, inspect the `CI` run for that exact commit. The workflow installs from
the frozen pnpm lockfile, audits dependencies, migrates a fresh PostgreSQL 16
database, checks Prisma schema parity, runs API and web tests, and builds all
workspaces. A green run does not verify production settings or a production
database.

### Check public read-only endpoints

Set `PRODUCTION_ORIGIN` in the operator's shell to the already-approved HTTPS
origin; do not put credentials in the URL. These are GET requests only:

```bash
: "${PRODUCTION_ORIGIN:?Set PRODUCTION_ORIGIN to the approved HTTPS origin}"
curl --fail --silent --show-error --max-time 10 --output /dev/null --write-out 'web HTTP %{http_code}\n' "$PRODUCTION_ORIGIN/"
curl --fail --silent --show-error --max-time 10 "$PRODUCTION_ORIGIN/api/health"
curl --fail --silent --show-error --max-time 10 "$PRODUCTION_ORIGIN/api/catalog/status"
```

The catalog status reports configuration presence only; it does not prove that
FoxReload is reachable or that catalog data is current. Do not probe write routes.
If the approved host is not known or the service owner has not authorized a live
read, leave this check blocked rather than guessing a hostname.

### Inspect host services and proxy without changing them

The repository does not define the VPS OS, service-unit names, or external proxy.
On a Linux host where these tools and services are confirmed, an operator may use:

```bash
sudo systemctl --no-pager --full status nginx
sudo nginx -t
sudo ss -ltnp
```

`nginx -t` validates the currently loaded Nginx configuration; it does not prove
that DNS, public TLS, firewall policy, or routes are correct. Do not dump proxy
configuration or process environments into shared logs because they may contain
secrets. Confirm from the effective configuration that only the intended web
listener is public and the API remains loopback-only.

### Inspect migration state and prepare a backup artifact

Only if the database owner authorizes read-only inspection, set `DATABASE_URL` in
the protected shell without printing it, and check migration status:

```bash
pnpm --dir apps/api exec prisma migrate status --schema ../../prisma/schema.prisma
```

This reads migration metadata; it does not prove that the baseline matches the
existing schema. Do not run `migrate resolve`, `migrate deploy`, or any schema
change as part of readiness checks.

An approved operator can create a custom-format logical backup without changing
the source database. This writes a sensitive backup file on the host, so use only
an approved encrypted/private destination with sufficient space and retention:

```bash
umask 077
: "${DATABASE_URL:?Set DATABASE_URL in the protected shell}"
: "${BACKUP_DIR:?Set BACKUP_DIR to the approved private backup location}"
BACKUP_FILE="$BACKUP_DIR/esimmobile-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --no-owner --no-acl --file="$BACKUP_FILE" "$DATABASE_URL"
pg_restore --list "$BACKUP_FILE" >/dev/null
```

Listing the archive proves only that `pg_restore` can read its table of contents;
it is not a restore test. A restore drill writes to a separate disposable database
and is an external, explicitly approved operation. Do not point restore commands
at production or claim a backup is restorable until an isolated restore and
application-level verification have been completed.

## External blockers — must be confirmed outside this repository

Treat each item as **BLOCKED / UNVERIFIED** until its named owner supplies dated
evidence. Source review or a green CI run does not clear these blockers.

| Blocker | Required external confirmation |
|---|---|
| Server/VPS | Correct host and release, service/process health, resource capacity, access controls, restart behavior, log handling, and an approved maintenance/recovery owner. |
| DNS, TLS, firewall, reverse proxy | Intended records and certificate, renewal ownership, exposed ports, effective proxy routing, and confirmation that API port 3001 is not public. |
| SMTP | Operator-controlled mailbox, provider credentials installed only server-side, sender-domain authentication, and controlled mailbox delivery/reset verification. |
| FoxReload | Production account/API permissions, current contract and order semantics, webhook registration/signature contract, balance/reconciliation process, and explicit approval before any live order or worker execution. |
| Pally | Merchant onboarding, current production API/callback contract and credentials, verified payment reconciliation, and explicit approval before checkout or real payment. |
| Backup/restore | Approved encrypted backup destination and retention, fresh backup, isolated restore rehearsal, verification of application data, and protected recovery of the eSIM encryption key. |
| Legal/seller | Seller identity and role, tax/receipt and refund responsibilities, terms/privacy/consent, personal-data location/retention/transfers, and qualified legal review. |
| Rollback | Release owner has documented the actual deployment mechanism, retained the prior artifact/commit, identified schema compatibility constraints, and rehearsed recovery on an isolated environment. No deployment or rollback mechanism is defined here. |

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
- GitHub Actions validates migrations against a fresh disposable PostgreSQL 16
  database; this does not prove that the production database is safe to migrate.
- The API health routes report process liveness only. They do not query the
  database or verify SMTP, providers, worker scheduling, or backup recovery.
- No production reverse-proxy, VPS service definition, backup/restore procedure,
  deployment procedure, rollback procedure, or worker schedule is defined here.
